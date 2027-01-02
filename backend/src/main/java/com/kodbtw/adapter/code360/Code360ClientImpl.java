package com.kodbtw.adapter.code360;

import com.fasterxml.jackson.databind.JsonNode;
import com.kodbtw.adapter.code360.dto.Code360Stats;
import com.kodbtw.adapter.support.ProfileMetricParser;
import com.kodbtw.exception.PlatformApiException;
import com.kodbtw.exception.ResourceNotFoundException;
import org.jsoup.Jsoup;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

/** Reads public Code360 profile data or looks up a contest rating by profile UUID. */
@Component
public class Code360ClientImpl implements Code360Client {

    private static final String PROFILE_URL = "https://www.naukri.com/code360/profile/{handle}";
    private static final String USER_AGENT = "KodBTW/1.0 (coding-profile statistics; contact via project repository)";
    private static final String HANDLE_PATTERN = "(?!\\.{1,2}$)[A-Za-z0-9_.-]{1,50}";

    private final RestClient restClient;
    private static final String RATING_URL =
            "https://www.naukri.com/code360/api/v3/public_section/user_rating_data?uuid={handle}";
    private static final String CLIST_PAGE = "https://clist.by/resource/naukri.com/code360/";
    private static final Pattern ACCOUNT = Pattern.compile("/account/([A-Za-z0-9_.-]{1,50})/resource/naukri[.]com/code360/");

    @Value("${app.clist.username:}")
    private String clistUser = "";
    @Value("${app.clist.api-key:}")
    private String clistKey = "";
    private Map<String, Integer> publishedRatings = Map.of();
    private long expiresAt;

    public Code360ClientImpl() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(5));
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .defaultHeader(HttpHeaders.USER_AGENT, USER_AGENT)
                .build();
    }

    public Code360ClientImpl(RestClient restClient) {
        this.restClient = restClient;
    }

    @Override
    public Code360Stats fetchStats(String username) {
        if (username == null || !username.trim().matches(HANDLE_PATTERN)) {
            throw new ResourceNotFoundException("Code360 handle is invalid");
        }
        String handle = username.trim();
        if (handle.matches("(?i)[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}")) {
            return contestStats(handle.toLowerCase(java.util.Locale.ROOT));
        }
        String body;
        try {
            body = restClient.get()
                    .uri(PROFILE_URL, handle)
                    .accept(MediaType.TEXT_HTML)
                    .retrieve()
                    .body(String.class);
        } catch (HttpStatusCodeException exception) {
            int status = exception.getStatusCode().value();
            if (status == 404) {
                throw new ResourceNotFoundException("Code360 profile not found");
            }
            if (status == 403) {
                throw new PlatformApiException("Code360 access was denied", exception);
            }
            if (status == 429) {
                throw new PlatformApiException("Code360 rate limit exceeded", exception);
            }
            if (status >= 500) {
                throw new PlatformApiException("Code360 returned an HTTP error", exception);
            }
            throw new PlatformApiException("Code360 returned an unexpected HTTP status", exception);
        } catch (RestClientException exception) {
            throw new PlatformApiException("Failed to communicate with Code360", exception);
        }

        if (body == null || body.isBlank()) {
            throw new PlatformApiException("Code360 returned an empty profile page");
        }

        Integer totalSolved = ProfileMetricParser.findInteger(body,
                "totalProblemsSolved", "problemsSolved", "totalSolved", "problemCount");
        Integer rating = ProfileMetricParser.findInteger(body,
                "currentRating", "rating", "contestRating");
        Integer contests = ProfileMetricParser.findInteger(body,
                "contestsAttended", "contestsParticipated", "contestCount", "contestsCount");
        Integer currentStreak = ProfileMetricParser.findInteger(body,
                "currentStreak", "streak");
        Integer longestStreak = ProfileMetricParser.findInteger(body,
                "longestStreak", "maxStreak");

        if (totalSolved == null && rating == null && contests == null
                && currentStreak == null && longestStreak == null) {
            throw new PlatformApiException("Code360 profile page did not expose usable statistics");
        }
        if (isNegative(totalSolved) || isNegative(rating) || isNegative(contests)
                || isNegative(currentStreak) || isNegative(longestStreak)) {
            throw new PlatformApiException("Code360 profile page returned invalid statistics");
        }

        return new Code360Stats(totalSolved, rating, contests, currentStreak, longestStreak);
    }

    // Code360 contest histories are indexed by UUID. Never guess a UUID from a display name.
    private Code360Stats contestStats(String id) {
        try {
            JsonNode result = restClient.get().uri(RATING_URL, id).accept(MediaType.APPLICATION_JSON)
                    .retrieve().body(JsonNode.class);
            if (result != null) {
                JsonNode data = result.path("data");
                if (data.hasNonNull("uuid") && !id.equalsIgnoreCase(data.path("uuid").asText())) {
                    throw new PlatformApiException("Code360 profile mismatch");
                }
                Integer rating = number(data.path("current_user_rating"));
                if (rating != null && rating > 0) {
                    // A contest series isn't an all-time solved count.
                    return new Code360Stats(null, rating, null, null, null);
                }
            }
        } catch (RestClientException ignored) {
            // Only a matching account on the independent public index can supply a fallback.
        }
        try {
            if (!clistUser.isBlank() && !clistKey.isBlank()) {
                JsonNode result = restClient.get()
                        .uri("https://clist.by/api/v4/account/?resource_id=136&handle={id}&limit=1", id)
                        .header(HttpHeaders.AUTHORIZATION, "ApiKey " + clistUser + ":" + clistKey)
                        .accept(MediaType.APPLICATION_JSON).retrieve().body(JsonNode.class);
                if (result != null && result.path("objects").isArray()) {
                    for (JsonNode row : result.path("objects")) {
                        if (row.path("resource_id").asInt() != 136 || !id.equals(row.path("handle").asText())) continue;
                        Integer rating = number(row.path("rating"));
                        Integer contests = number(row.path("n_contests"));
                        if (rating != null || contests != null) {
                            return new Code360Stats(null, rating, contests, null, null);
                        }
                    }
                }
            } else {
                Integer rating = publicRatings().get(id);
                if (rating != null) return new Code360Stats(null, rating, null, null, null);
            }
        } catch (RestClientException ignored) {
            // Do not expose provider bodies or authentication details in client errors.
        }
        throw new PlatformApiException("No matching public Code360 contest statistics");
    }

    // Without credentials the resource page only covers the published top ratings.
    // Cache that single public page across users, including misses, for fifteen minutes.
    private synchronized Map<String, Integer> publicRatings() {
        long now = System.currentTimeMillis();
        if (now < expiresAt) return publishedRatings;
        String page = restClient.get().uri(CLIST_PAGE).accept(MediaType.TEXT_HTML).retrieve().body(String.class);
        Map<String, Integer> fresh = new HashMap<>();
        if (page != null) {
            for (var table : Jsoup.parse(page).select("table")) {
                if (!table.select("th").text().equalsIgnoreCase("N Handle Rating")) continue;
                for (var row : table.select("tr")) {
                    var cells = row.select("td");
                    if (cells.size() != 3) continue;
                    var link = cells.get(1).selectFirst("a[href^=/account/]");
                    if (link == null) continue;
                    var match = ACCOUNT.matcher(link.attr("href"));
                    String value = cells.get(2).text();
                    if (match.matches() && value.matches("[0-9]{1,6}")) {
                        fresh.put(match.group(1), Integer.valueOf(value));
                    }
                }
            }
        }
        publishedRatings = Map.copyOf(fresh);
        expiresAt = now + Duration.ofMinutes(15).toMillis();
        return publishedRatings;
    }

    private static Integer number(JsonNode value) {
        String digits = value.asText("");
        return digits.matches("[0-9]{1,8}") ? Integer.valueOf(digits) : null;
    }

    private boolean isNegative(Integer value) {
        return value != null && value < 0;
    }
}
