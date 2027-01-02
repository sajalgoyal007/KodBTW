package com.kodbtw.adapter.codechef;

import com.kodbtw.adapter.codechef.dto.CodeChefApiResponse;

public interface CodeChefClient {
    CodeChefApiResponse fetchProfile(String handle);

    /** The stats provider omits contests. Only an explicit public profile count is usable. */
    default java.util.Optional<Integer> fetchContestCount(String handle) {
        return java.util.Optional.empty();
    }
}
