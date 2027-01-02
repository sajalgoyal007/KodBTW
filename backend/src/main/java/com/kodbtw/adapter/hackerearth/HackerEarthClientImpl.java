package com.kodbtw.adapter.hackerearth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kodbtw.adapter.hackerearth.dto.HackerEarthStats;
import com.kodbtw.exception.PlatformApiException;
import com.kodbtw.exception.ResourceNotFoundException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.io.IOException;
import java.time.Duration;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;

/** Reads published contests from the public rating graph. Badge points are not a contest rating. */
@Component
public class HackerEarthClientImpl implements HackerEarthClient {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Pattern DATA = Pattern.compile("\\bvar\\s+dataset\\s*=\\s*\\[");
    private static final String PROFILE_URL = "https://www.hackerearth.com/ratings/AJAX/rating-graph/{handle}/";
    private static final String USER_AGENT = "KodBTW/1.0 (coding-profile statistics; contact via project repository)";
    private static final String HANDLE_PATTERN = "(?!\\.{1,2}$)[A-Za-z0-9_.-]{1,50}";

    private final RestClient restClient;

    public HackerEarthClientImpl() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(9));
        factory.setReadTimeout(Duration.ofSeconds(9));
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .defaultHeader(HttpHeaders.USER_AGENT, USER_AGENT)
                .build();
    }

    public HackerEarthClientImpl(RestClient restClient) {
        this.restClient = restClient;
    }

    @Override
    public HackerEarthStats fetchStats(String username) {
        if (username == null || !username.trim().matches(HANDLE_PATTERN)) {
            throw new ResourceNotFoundException("HackerEarth handle is invalid");
        }
        String handle = username.trim();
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
                throw new ResourceNotFoundException("HackerEarth profile not found");
            }
            if (status == 403) {
                throw new PlatformApiException("HackerEarth access was denied", exception);
            }
            if (status == 429) {
                throw new PlatformApiException("HackerEarth rate limit exceeded", exception);
            }
            if (status >= 500) {
                throw new PlatformApiException("HackerEarth returned an HTTP error", exception);
            }
            throw new PlatformApiException("HackerEarth returned an unexpected HTTP status", exception);
        } catch (RestClientException exception) {
            throw new PlatformApiException("Failed to communicate with HackerEarth", exception);
        }

        if (body == null || body.isBlank()) {
            throw new PlatformApiException("HackerEarth returned an empty profile page");
        }

        var match = DATA.matcher(body);
        if (!match.find()) throw unavailable();
        Set<String> contests = new HashSet<>();
        Integer latest = null;
        // Read JSON only. Never execute provider scripts or interpret profile text as metrics.
        try (var parser = JSON.createParser(body.substring(match.end() - 1))) {
            JsonNode history = JSON.readTree(parser);
            if (history == null || !history.isArray()) throw unavailable();
            for (JsonNode row : history) {
                if (!row.path("published").asBoolean(false) && row.path("published").asInt() != 1) continue;
                String event = row.path("event_url").asText("");
                JsonNode rating = row.path("rating");
                if (!event.startsWith("/challenges/") || !rating.isIntegralNumber()
                        || !rating.canConvertToInt() || rating.intValue() < 0) throw unavailable();
                if (contests.add(event)) latest = rating.intValue();
            }
        } catch (IOException e) {
            throw new PlatformApiException("Invalid HackerEarth rating data", e);
        }
        if (latest == null) throw unavailable();
        return new HackerEarthStats(latest, null, contests.size(), null);
    }

    private PlatformApiException unavailable() {
        return new PlatformApiException("HackerEarth has no published contest ratings available");
    }
}
