package com.enterprise.platform.hiring;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class JobDeadlineScheduler {

    private final HiringService hiringService;

    /**
     * Periodically close published jobs whose application deadline has passed.
     * Runs every 60 seconds regardless of user session activity.
     */
    @Scheduled(fixedDelay = 60000)
    public void closeExpiredJobs() {
        int closedCount = hiringService.closeExpiredPublishedJobs();
        if (closedCount > 0) {
            log.info("Automatically closed {} job opening(s) past their application deadline", closedCount);
        }
    }
}
