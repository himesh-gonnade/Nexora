package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(
    name = "candidate_table_configs",
    uniqueConstraints = @UniqueConstraint(name = "uk_cand_table_config_company_user", columnNames = {"company_id", "user_id"})
)
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class CandidateTableConfig extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "columns_json", nullable = false, columnDefinition = "TEXT")
    private String columnsJson;
}
