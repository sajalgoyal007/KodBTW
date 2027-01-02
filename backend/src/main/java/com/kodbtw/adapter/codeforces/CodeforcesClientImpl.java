package com.kodbtw.adapter.codeforces;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kodbtw.adapter.codeforces.dto.CodeforcesDto;
import com.kodbtw.exception.PlatformApiException;
import com.kodbtw.exception.ResourceNotFoundException;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.io.IOException;
import java.time.Duration;
import java.util.HashSet;
import java.util.OptionalInt;
import java.util.Set;

/**
 * Implementation of {@link CodeforcesClient} using Spring's {@link RestClient}.
 *
 * <p>Uses the official public Codeforces API:
 * {@code GET https://codeforces.com/api/user.info?handles=<handle>}
 *
 * <p>This is a fully public endpoint. No API key, authentication token,
 * cookies, or browser automation is used. Only a public Codeforces handle is required.
 *
 * <p>Rate limiting: Codeforces documentation specifies no more than one request every
 * two seconds. The sync service applies this spacing across Codeforces sync calls.
 * This client does not implement aggressive retries.
 * If rate-limited, the error is propagated cleanly.
 */
@Component
public class CodeforcesClientImpl implements CodeforcesClient {

    private static final String CODEFORCES_API_URL = "https://codeforces.com/api/user.info";

    private static final ObjectMapper JSON = new ObjectMapper();
    private final RestClient restClient;
    private long lastCall;

    private synchronized void pace() {
        long remaining = Duration.ofMillis(2050).toNanos() - (System.nanoTime() - lastCall);
        try {
            if (lastCall != 0 && remaining > 0) Thread.sleep(Duration.ofNanos(remaining));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new PlatformApiException("Codeforces sync interrupted", e);
        }
        lastCall = System.nanoTime();
    }

    public CodeforcesClientImpl() {
        this(createDefaultRestClient());
    }

    public CodeforcesClientImpl(RestClient restClient) {
        this.restClient = restClient;
    }

    private static RestClient createDefaultRestClient() {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(5));
        requestFactory.setReadTimeout(Duration.ofSeconds(12));

        return RestClient.builder()
                .requestFactory(requestFactory)
                .build();
    }

    @Override
    public CodeforcesDto.UserInfo fetchUserInfo(String handle) {
        if (handle == null || handle.isBlank()) {
            throw new ResourceNotFoundException("Codeforces handle cannot be blank");
        }

        String trimmedHandle = handle.trim();

        CodeforcesDto.ApiResponse response;
        try {
            pace();
            response = restClient.get()
                    .uri(CODEFORCES_API_URL + "?handles={handle}", trimmedHandle)
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(CodeforcesDto.ApiResponse.class);
        } catch (RestClientException ex) {
            String message = ex.getMessage();
            // Codeforces returns HTTP 400 for user-not-found, which RestClient treats as a client error
            if (message != null && message.contains("400")) {
                throw new ResourceNotFoundException("Codeforces user not found: " + trimmedHandle);
            }
            throw new PlatformApiException("Failed to communicate with Codeforces API: " + message, ex);
        } catch (Exception ex) {
            throw new PlatformApiException("Unexpected error calling Codeforces API: " + ex.getMessage(), ex);
        }

        if (response == null) {
            throw new PlatformApiException("Empty response received from Codeforces API");
        }

        if ("FAILED".equals(response.status())) {
            String comment = response.comment();
            if (comment != null && comment.toLowerCase().contains("not found")) {
                throw new ResourceNotFoundException("Codeforces user not found: " + trimmedHandle);
            }
            throw new PlatformApiException("Codeforces API error: " + comment);
        }

        if (response.result() == null || response.result().isEmpty()) {
            throw new ResourceNotFoundException("Codeforces user not found: " + trimmedHandle);
        }

        return response.result().get(0);
    }

    @Override
    public OptionalInt fetchSolved(String handle) {
        pace();
        try {
            // Without count, user.status returns all public submissions. Parse one at a time
            // so a long history never has to fit into a single DTO list on the free instance.
            return restClient.get()
                    .uri("https://codeforces.com/api/user.status?handle={handle}", handle.trim())
                    .accept(MediaType.APPLICATION_JSON)
                    .exchange((request, response) -> {
                        if (!response.getStatusCode().is2xxSuccessful()) {
                            throw new PlatformApiException("Codeforces submissions HTTP " + response.getStatusCode().value());
                        }
                        try (var parser = JSON.createParser(response.getBody())) {
                            return OptionalInt.of(solvedCount(parser));
                        }
                    });
        } catch (RestClientException e) {
            throw new PlatformApiException("Codeforces submissions unavailable", e);
        }
    }

    private static int solvedCount(JsonParser parser) throws IOException {
        Set<String> solved = new HashSet<>();
        boolean ok = false;
        boolean history = false;
        if (parser.nextToken() != JsonToken.START_OBJECT) throw invalidHistory();
        while (parser.nextToken() == JsonToken.FIELD_NAME) {
            String field = parser.currentName();
            JsonToken value = parser.nextToken();
            if ("status".equals(field)) {
                ok = "OK".equals(parser.getValueAsString());
            } else if ("result".equals(field) && value == JsonToken.START_ARRAY) {
                while (parser.nextToken() != JsonToken.END_ARRAY) {
                    if (parser.currentToken() != JsonToken.START_OBJECT) throw invalidHistory();
                    JsonNode submission = JSON.readTree(parser);
                    if (!"OK".equals(submission.path("verdict").asText())) continue;
                    JsonNode problem = submission.path("problem");
                    String index = problem.path("index").asText("");
                    String contest = problem.path("contestId").asText(submission.path("contestId").asText(""));
                    String group = contest.isBlank() ? problem.path("problemsetName").asText("") : contest;
                    if (group.isBlank() || index.isBlank()) throw invalidHistory();
                    solved.add(group + ":" + index);
                }
                history = true;
            } else {
                parser.skipChildren();
            }
        }
        if (!ok || !history || parser.currentToken() != JsonToken.END_OBJECT) throw invalidHistory();
        return solved.size();
    }

    private static PlatformApiException invalidHistory() {
        return new PlatformApiException("Invalid Codeforces submission history");
    }
}
