package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "wf_salary_structure_versions",
       uniqueConstraints = @UniqueConstraint(name = "uk_wfssv_struct_ver", columnNames = {"structure_id", "version_number"}))
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfSalaryStructureVersion extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "structure_id", nullable = false)
    private WfSalaryStructure structure;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "formula_expression", nullable = false, columnDefinition = "TEXT")
    private String formulaExpression;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
}
