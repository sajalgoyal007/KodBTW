package com.kodbtw.controller;

import com.kodbtw.entity.Platform;
import com.kodbtw.entity.Profile;
import com.kodbtw.entity.User;
import com.kodbtw.repository.ProfileRepository;
import com.kodbtw.service.PlatformStatsSourcePolicy;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.*;

/** Rankings and calendar share the same snapshot eligibility and membership rules. */
@RestController
@RequestMapping("/api/community")
public class CommunityController {
    private final NamedParameterJdbcTemplate jdbc;
    private final ProfileRepository profiles;

    public CommunityController(NamedParameterJdbcTemplate jdbc, ProfileRepository profiles) {
        this.jdbc = jdbc;
        this.profiles = profiles;
    }

    public enum Scope { GLOBAL, COUNTRY, STATE, COLLEGE, ME }
    public record Member(long id, String username, String name, long solved, long position) {}
    public record Activity(String groupName, String missing, Map<String,Long> days,
                           Map<String,Long> totals, long solved, long participants,
                           Long myRank, List<Member> members) {}

    @GetMapping("/activity")
    @Transactional(readOnly = true)
    public Activity activity(@AuthenticationPrincipal User user, @RequestParam YearMonth month,
                             @RequestParam(defaultValue = "GLOBAL") Scope scope,
                             @RequestParam(required = false) Platform platform,
                             @RequestParam(defaultValue = "0") int page) {
        YearMonth now = YearMonth.now(ZoneOffset.UTC);
        if (month.isBefore(now.minusMonths(60)) || month.isAfter(now) || page < 0 || page > 100000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        Profile profile = profiles.findByUserId(user.getId()).orElseGet(Profile::new);
        Map<String,Object> args = new HashMap<>();
        args.put("me", user.getId());
        args.put("sources", PlatformStatsSourcePolicy.eligibleSources());
        args.put("start", month.atDay(1));
        args.put("end", month.plusMonths(1).atDay(1));
        args.put("offset", page * 10);
        String label = scope == Scope.ME ? "My activity" : "Global";
        StringBuilder from = new StringBuilder("""
                FROM platform_stat_snapshots s
                JOIN platform_accounts a ON a.user_id=s.user_id AND a.platform=s.platform
                LEFT JOIN profiles p ON p.user_id=s.user_id
                WHERE s.source IN (:sources) AND s.total_solved IS NOT NULL
                AND s.platform <> 'ALGOMASTER'
                """);
        if (platform != null) {
            from.append(" AND s.platform=:platform");
            args.put("platform", platform.name());
        }
        if (scope == Scope.ME) from.append(" AND s.user_id=:me");
        if (scope == Scope.COLLEGE) {
            if (blank(profile.getCollege())) return incomplete("college");
            label = profile.getCollege().trim();
            args.put("college", label);
            from.append(" AND LOWER(TRIM(p.college))=LOWER(:college)");
        }
        if (scope == Scope.COUNTRY || scope == Scope.STATE) {
            if (blank(profile.getCountry())) return incomplete("country");
            label = profile.getCountry().trim();
            args.put("country", label);
            from.append(" AND LOWER(TRIM(p.country))=LOWER(:country)");
            if (scope == Scope.STATE) {
                if (blank(profile.getState())) return incomplete("state");
                args.put("region", profile.getState().trim());
                from.append(" AND LOWER(TRIM(p.region_state))=LOWER(:region)");
                label = profile.getState() + ", " + label;
            }
        }
        // Compare with the previous observed total even across a month boundary.
        // A first sync is a baseline. Corrections and missing data add no activity.
        String previous = """
                (SELECT b.total_solved FROM platform_stat_snapshots b
                 WHERE b.user_id=s.user_id AND b.platform=s.platform AND b.snapshot_date<s.snapshot_date
                 AND b.total_solved IS NOT NULL AND b.source IN (:sources)
                 ORDER BY b.snapshot_date DESC LIMIT 1)
                """;
        Map<String,Long> days = new TreeMap<>();
        jdbc.query("SELECT s.snapshot_date, SUM(GREATEST(0,COALESCE(s.total_solved-" + previous + ",0))) "
                + from + " AND s.snapshot_date>=:start AND s.snapshot_date<:end GROUP BY s.snapshot_date",
                args, rs -> { days.put(rs.getDate(1).toString(), rs.getLong(2)); });

        String latest = from + """
                 AND NOT EXISTS (SELECT 1 FROM platform_stat_snapshots b
                   WHERE b.user_id=s.user_id AND b.platform=s.platform AND b.snapshot_date>s.snapshot_date
                   AND b.total_solved IS NOT NULL AND b.source IN (:sources))
                """;
        Map<String,Long> totals = new TreeMap<>();
        jdbc.query("SELECT s.platform,SUM(s.total_solved) " + latest + " GROUP BY s.platform",
                args, rs -> { totals.put(rs.getString(1), rs.getLong(2)); });
        String ranked = """
                SELECT s.user_id, p.username, p.display_name, SUM(s.total_solved) AS solved,
                    ROW_NUMBER() OVER (ORDER BY SUM(s.total_solved) DESC,s.user_id) AS pos
                """ + latest + " GROUP BY s.user_id,p.username,p.display_name";
        List<Member> members = new ArrayList<>();
        long[] counts = new long[2];
        jdbc.query("SELECT r.*, COUNT(*) OVER () AS participants FROM (" + ranked + ") r"
                + " ORDER BY pos LIMIT 10 OFFSET :offset", args, rs -> {
            members.add(new Member(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getLong(4), rs.getLong(5)));
            counts[0] = rs.getLong(6);
            if (rs.getLong(1) == user.getId()) counts[1] = rs.getLong(5);
        });
        if (!totals.isEmpty() && counts[1] == 0) {
            jdbc.query("SELECT COUNT(*), MAX(CASE WHEN user_id=:me THEN pos END) FROM (" + ranked + ") q",
                    args, rs -> { counts[0] = rs.getLong(1); counts[1] = rs.getLong(2); });
        }
        return new Activity(label, null, days, totals, totals.values().stream().mapToLong(Long::longValue).sum(),
                counts[0], counts[1] == 0 ? null : counts[1], members);
    }

    private static boolean blank(String value) { return value == null || value.isBlank(); }
    private static Activity incomplete(String field) {
        return new Activity(null, field, Map.of(), Map.of(), 0, 0, null, List.of());
    }
}
