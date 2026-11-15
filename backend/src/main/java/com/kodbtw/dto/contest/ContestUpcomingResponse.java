package com.kodbtw.dto.contest;

import java.time.Instant;
import java.util.List;

/**
 * Public multi-platform snapshot of every contest that is either ongoing or
 * starts in the future, backed by {@code contest_events}.
 */
public record ContestUpcomingResponse(
        Instant generatedAt,
        String timeZone,
        List<ContestEventDto> contests
) {
}
