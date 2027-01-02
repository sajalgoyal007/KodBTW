package com.kodbtw.adapter.impl;

import com.kodbtw.adapter.PlatformAdapter;
import com.kodbtw.adapter.codeforces.CodeforcesClient;
import com.kodbtw.adapter.codeforces.dto.CodeforcesDto;
import com.kodbtw.dto.PlatformStats;
import com.kodbtw.entity.Platform;
import com.kodbtw.entity.PlatformAccount;
import com.kodbtw.exception.PlatformApiException;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.OptionalInt;

/** Combines official user.info ratings with distinct accepted problems from user.status. */
@Component
public class CodeforcesAdapter implements PlatformAdapter {

    private final CodeforcesClient codeforcesClient;

    public CodeforcesAdapter(CodeforcesClient codeforcesClient) {
        this.codeforcesClient = codeforcesClient;
    }

    @Override
    public Platform getPlatform() {
        return Platform.CODEFORCES;
    }

    @Override
    public PlatformStats fetchStats(PlatformAccount account) {
        String handle = account.getUsername();
        String profileUrl = (account.getProfileUrl() != null && !account.getProfileUrl().isBlank())
                ? account.getProfileUrl()
                : "https://codeforces.com/profile/" + handle;

        CodeforcesDto.UserInfo userInfo = codeforcesClient.fetchUserInfo(handle);

        OptionalInt solved;
        try {
            solved = codeforcesClient.fetchSolved(handle);
        } catch (PlatformApiException failure) {
            // Preserve a previous successful snapshot on refresh. On the first sync
            // ratings can stand alone, but an unrated account has no useful fallback.
            if (account.getLastSuccessAt() != null || (userInfo.rating() == null && userInfo.maxRating() == null)
                    || Thread.currentThread().isInterrupted()) throw failure;
            solved = OptionalInt.empty();
        }
        Integer rating = userInfo.rating();
        Integer maxRating = userInfo.maxRating();

        return PlatformStats.builder()
                .platform(Platform.CODEFORCES)
                .username(handle)
                .profileUrl(profileUrl)
                .totalProblemsSolved(solved.isPresent() ? solved.getAsInt() : null)
                .easySolved(null)            // Not available from user.info
                .mediumSolved(null)          // Not available from user.info
                .hardSolved(null)            // Not available from user.info
                .rating(rating)
                .maxRating(maxRating)
                .rank(null)                  // The API's rank is a title, not a numeric global rank
                .contestsParticipated(null)  // Not available from user.info
                .currentStreak(null)         // Not available from user.info
                .longestStreak(null)         // Not available from user.info
                .lastSyncedAt(LocalDateTime.now(java.time.ZoneOffset.UTC))
                .source("CODEFORCES_REAL")
                .build();
    }
}
