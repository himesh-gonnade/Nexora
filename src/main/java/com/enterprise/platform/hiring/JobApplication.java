package com.enterprise.platform.hiring;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.hiring.candidates.Candidate;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(
    name = "job_applications",
    uniqueConstraints = @UniqueConstraint(name = "uk_applications_job_candidate", columnNames = {"job_id", "candidate_id"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobApplication extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private JobOpening job;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_id", nullable = false)
    private User candidate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "candidate_record_id")
    private Candidate candidateRecord;

    @Enumerated(EnumType.STRING)
    @Column(name = "stage", nullable = false, length = 50)
    private ApplicationStage stage;

    @Column(name = "current_stage_key", length = 100)
    private String currentStageKey;

    @Column(name = "cover_letter", columnDefinition = "TEXT")
    private String coverLetter;

    @Column(name = "resume_snapshot_url", length = 500)
    private String resumeSnapshotUrl;

    @Column(name = "resume_snapshot_filename", length = 255)
    private String resumeSnapshotFilename;

    @Column(name = "resume_data")
    private byte[] resumeData;

    @Column(name = "resume_content_type", length = 150)
    private String resumeContentType;

    @Column(name = "resume_size_bytes")
    private Long resumeSizeBytes;

    @Column(name = "resume_uploaded_at")
    private Instant resumeUploadedAt;

    @Column(name = "hr_notes", columnDefinition = "TEXT")
    private String hrNotes;

    @Column(name = "form_responses", columnDefinition = "TEXT")
    private String formResponses;

    @Column(name = "applied_at", nullable = false)
    private Instant appliedAt;
}
