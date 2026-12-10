package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "candidate_import_jobs")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateImportJob extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "file_type", nullable = false, length = 20)
    private String fileType;

    @Column(name = "status", nullable = false, length = 40)
    private String status;

    @Builder.Default
    @Column(name = "total_rows", nullable = false)
    private int totalRows = 0;

    @Builder.Default
    @Column(name = "valid_rows", nullable = false)
    private int validRows = 0;

    @Builder.Default
    @Column(name = "invalid_rows", nullable = false)
    private int invalidRows = 0;

    @Builder.Default
    @Column(name = "duplicate_rows", nullable = false)
    private int duplicateRows = 0;

    @Builder.Default
    @Column(name = "imported_rows", nullable = false)
    private int importedRows = 0;

    @Column(name = "column_mapping_json", columnDefinition = "TEXT")
    private String columnMappingJson;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
}
