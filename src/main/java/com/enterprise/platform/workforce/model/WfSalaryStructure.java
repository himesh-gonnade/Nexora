package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import com.enterprise.platform.workforce.model.WorkforceEnums.CompensationModel;
import com.enterprise.platform.workforce.model.WorkforceEnums.RoundingRule;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "wf_salary_structures")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfSalaryStructure extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "compensation_model", nullable = false, length = 40)
    private CompensationModel compensationModel;

    @Column(name = "formula_expression", nullable = false, columnDefinition = "TEXT")
    private String formulaExpression;

    @Enumerated(EnumType.STRING)
    @Column(name = "rounding_rule", nullable = false, length = 30)
    @Builder.Default
    private RoundingRule roundingRule = RoundingRule.ROUND_HALF_UP_2;

    @Column(name = "current_version", nullable = false)
    @Builder.Default
    private int currentVersion = 1;

    @Column(name = "active", nullable = false)
    @Builder.Default
    private boolean active = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
}
