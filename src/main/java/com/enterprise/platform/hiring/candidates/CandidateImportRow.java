package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(name = "candidate_import_rows")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateImportRow extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "import_job_id", nullable = false)
    private CandidateImportJob importJob;

    @Column(name = "row_number", nullable = false)
    private int rowNumber;

    @Column(name = "raw_data_json", nullable = false, columnDefinition = "TEXT")
    private String rawDataJson;

    @Column(name = "mapped_data_json", columnDefinition = "TEXT")
    private String mappedDataJson;

    @Column(name = "row_status", nullable = false, length = 40)
    private String rowStatus;

    @Column(name = "error_message", columnDefinition = "TEXT")
    private String errorMessage;

    @Column(name = "created_candidate_id")
    private UUID createdCandidateId;
}
