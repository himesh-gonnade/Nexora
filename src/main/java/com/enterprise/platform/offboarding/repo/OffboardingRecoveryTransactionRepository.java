package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingRecoveryTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface OffboardingRecoveryTransactionRepository extends JpaRepository<OffboardingRecoveryTransaction, UUID> {
    List<OffboardingRecoveryTransaction> findAllByRecoveryIdOrderByRecordedAtDesc(UUID recoveryId);
    List<OffboardingRecoveryTransaction> findAllByRecoveryIdInOrderByRecordedAtDesc(List<UUID> recoveryIds);
}
