package com.enterprise.platform.assets.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "am_asset_categories",
        uniqueConstraints = @UniqueConstraint(name = "uk_am_cat_company_code", columnNames = {"company_id", "code"}))
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AssetCategoryEntity extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "code", nullable = false, length = 80)
    private String code;

    @Column(name = "system_default", nullable = false)
    @Builder.Default
    private boolean systemDefault = false;
}
