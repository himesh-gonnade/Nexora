package com.enterprise.platform.assets.model;

import com.enterprise.platform.assets.model.AssetEnums.AssetCategory;
import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.assets.model.AssetEnums.AssetStatus;
import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "am_assets")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class Asset extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "asset_code", nullable = false, length = 40)
    private String assetCode;

    @Column(name = "name", nullable = false, length = 200)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 80)
    private AssetCategory category;

    @Column(name = "brand", length = 120)
    private String brand;

    @Column(name = "model", length = 120)
    private String model;

    @Column(name = "serial_number", length = 150)
    private String serialNumber;

    @Column(name = "purchase_date")
    private LocalDate purchaseDate;

    @Column(name = "purchase_cost", precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal purchaseCost = BigDecimal.ZERO;

    @Column(name = "warranty_expiry_date")
    private LocalDate warrantyExpiryDate;

    @Column(name = "vendor", length = 200)
    private String vendor;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition", nullable = false, length = 40)
    @Builder.Default
    private AssetCondition condition = AssetCondition.GOOD;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private AssetStatus status = AssetStatus.AVAILABLE;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "invoice_filename", length = 255)
    private String invoiceFilename;

    @Column(name = "invoice_content_type", length = 150)
    private String invoiceContentType;

    @Column(name = "invoice_data")
    private byte[] invoiceData;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
}
