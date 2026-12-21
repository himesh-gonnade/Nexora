package com.enterprise.platform.hiring;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface JobApplicationRepository extends JpaRepository<JobApplication, UUID> {
    interface JobStageCountView {
        UUID getJobId();
        ApplicationStage getStage();
        long getCnt();
    }

    interface JobTodayCountView {
        UUID getJobId();
        long getCnt();
    }

    interface StageCountView {
        ApplicationStage getStage();
        long getCnt();
    }

    List<JobApplication> findAllByCompanyIdOrderByAppliedAtDesc(UUID companyId);
    Optional<JobApplication> findByIdAndCompanyId(UUID id, UUID companyId);
    List<JobApplication> findAllByCandidateIdOrderByAppliedAtDesc(UUID candidateId);
    List<JobApplication> findAllByCandidateRecordIdAndCompanyIdOrderByAppliedAtDesc(UUID candidateRecordId, UUID companyId);
    List<JobApplication> findAllByJobId(UUID jobId);
    boolean existsByJobIdAndCandidateId(UUID jobId, UUID candidateId);

    @Query("SELECT a.job.id AS jobId, a.stage AS stage, COUNT(a) AS cnt FROM JobApplication a WHERE a.company.id = :companyId GROUP BY a.job.id, a.stage")
    List<JobStageCountView> findStageCountsByCompanyId(@Param("companyId") UUID companyId);

    @Query("SELECT a.job.id AS jobId, COUNT(a) AS cnt FROM JobApplication a WHERE a.company.id = :companyId AND a.appliedAt >= :startOfDay AND a.appliedAt < :endOfDay GROUP BY a.job.id")
    List<JobTodayCountView> findTodayCountsByCompanyId(
            @Param("companyId") UUID companyId,
            @Param("startOfDay") Instant startOfDay,
            @Param("endOfDay") Instant endOfDay);

    @Query("SELECT a.stage AS stage, COUNT(a) AS cnt FROM JobApplication a WHERE a.company.id = :companyId AND a.job.id = :jobId GROUP BY a.stage")
    List<StageCountView> findStageCountsByCompanyIdAndJobId(@Param("companyId") UUID companyId, @Param("jobId") UUID jobId);

    long countByCompanyIdAndJobIdAndAppliedAtGreaterThanEqualAndAppliedAtLessThan(
            UUID companyId, UUID jobId, Instant startOfDay, Instant endOfDay);
}
