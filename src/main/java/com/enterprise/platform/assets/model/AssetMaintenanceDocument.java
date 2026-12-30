package com.enterprise.platform.assets.model;

import com.enterprise.platform.assets.model.AssetEnums.MaintenanceDocumentType;
import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "am_maintenance_documents")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class AssetMaintenanceDocument extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "maintenance_id", nullable = false)
    private AssetMaintenance maintenance;

    @Enumerated(EnumType.STRING)
    @Column(name = "document_type", nullable = false, length = 40)
    @Builder.Default
    private MaintenanceDocumentType documentType = MaintenanceDocumentType.OTHER;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "filename", nullable = false, length = 255)
    private String filename;

    @Column(name = "content_type", nullable = false, length = 150)
    private String contentType;

    @Column(name = "file_size")
    private Long fileSize;

    @Column(name = "file_data", nullable = false)
    private byte[] fileData;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "uploaded_by")
    private User uploadedBy;
}
