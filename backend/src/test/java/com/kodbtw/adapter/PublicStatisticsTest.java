package com.kodbtw.adapter;

import com.kodbtw.adapter.code360.Code360ClientImpl;
import com.kodbtw.adapter.codeforces.CodeforcesClientImpl;
import com.kodbtw.exception.PlatformApiException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class PublicStatisticsTest {
    private final RestClient.Builder http = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(http).build();
    private static final String STATUS = "https://codeforces.com/api/user.status?handle=sample";
    private static final String ID = "11111111-1111-1111-1111-111111111111";
    private static final String RATING = "https://www.naukri.com/code360/api/v3/public_section/user_rating_data?uuid=";

    @Test
    void countsAcceptedProblemsByContestAndIndex() {
        server.expect(requestTo(STATUS)).andRespond(withSuccess("""
                {"status":"OK","result":[
                  {"verdict":"OK","problem":{"contestId":4,"index":"A"}},
                  {"verdict":"OK","problem":{"contestId":4,"index":"A"}},
                  {"verdict":"WRONG_ANSWER","problem":{"contestId":3,"index":"B"}},
                  {"verdict":"OK","contestId":3,"problem":{"index":"A"}},
                  {"verdict":"OK","problem":{"problemsetName":"acmsguru","index":"101"}}
                ]}
                """, MediaType.APPLICATION_JSON));
        assertEquals(3, new CodeforcesClientImpl(http.build()).fetchSolved("sample").orElseThrow());
        server.verify();
    }

    @Test
    void emptySubmissionHistoryIsZero() {
        server.expect(requestTo(STATUS)).andRespond(withSuccess(
                "{\"status\":\"OK\",\"result\":[]}", MediaType.APPLICATION_JSON));
        assertEquals(0, new CodeforcesClientImpl(http.build()).fetchSolved("sample").orElseThrow());
    }

    @Test
    void failedHistoryCannotBecomeZero() {
        server.expect(requestTo(STATUS)).andRespond(withSuccess(
                "{\"status\":\"FAILED\",\"result\":[]}", MediaType.APPLICATION_JSON));
        assertThrows(PlatformApiException.class, () -> new CodeforcesClientImpl(http.build()).fetchSolved("sample"));
    }

    @Test
    void readsCode360RatingWithoutAddingContestSolves() {
        server.expect(requestTo(RATING + ID)).andRespond(withSuccess("""
                {"data":{"current_user_rating":1734,"user_rating_data":[{"problems_solved":4}]}}
                """, MediaType.APPLICATION_JSON));
        var stats = new Code360ClientImpl(http.build()).fetchStats(ID);
        assertEquals(1734, stats.rating());
        assertNull(stats.totalSolved());
        server.verify();
    }

    @Test
    void publicFallbackRequiresExactAccountAndRatingColumnAndCachesTable() {
        String other = "22222222-2222-2222-2222-222222222222";
        server.expect(requestTo(RATING + ID)).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        server.expect(requestTo("https://clist.by/resource/naukri.com/code360/")).andRespond(withSuccess("""
                <table><tr><th>N</th><th>Handle</th><th>Rating</th></tr>
                <tr><td>1</td><td><a href="/account/%s/resource/naukri.com/code360/">Demo</a></td>
                <td>2052</td></tr></table>
                <table><tr><th>N</th><th>Handle</th><th>Medals</th></tr>
                <tr><td>1</td><td><a href="/account/%s/resource/naukri.com/code360/">Demo</a></td>
                <td>91</td></tr></table>
                """.formatted(ID, other), MediaType.TEXT_HTML));
        server.expect(requestTo(RATING + other)).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        var client = new Code360ClientImpl(http.build());
        assertEquals(2052, client.fetchStats(ID).rating());
        assertThrows(PlatformApiException.class, () -> client.fetchStats(other));
        server.verify();
    }

    @Test
    void configuredClistUsesScopedRequestAndMatchesAccount() {
        server.expect(requestTo(RATING + ID)).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        server.expect(requestTo("https://clist.by/api/v4/account/?resource_id=136&handle=" + ID + "&limit=1"))
                .andRespond(withSuccess("""
                        {"objects":[{"resource_id":136,"handle":"%s","rating":1572,"n_contests":12}]}
                        """.formatted(ID), MediaType.APPLICATION_JSON));
        var client = new Code360ClientImpl(http.build());
        org.springframework.test.util.ReflectionTestUtils.setField(client, "clistUser", "fixture");
        org.springframework.test.util.ReflectionTestUtils.setField(client, "clistKey", "fixture");
        var result = client.fetchStats(ID);
        assertEquals(1572, result.rating());
        assertEquals(12, result.contestsParticipated());
        server.verify();
    }
}
