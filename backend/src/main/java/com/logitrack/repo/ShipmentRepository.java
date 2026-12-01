package com.logitrack.repo;

import com.logitrack.domain.Enums;
import com.logitrack.domain.Shipment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ShipmentRepository extends JpaRepository<Shipment, Long> {
    List<Shipment> findAllByOrderByIdDesc();

    Optional<Shipment> findByTrackingNumberIgnoreCase(String trackingNumber);

    Optional<Shipment> findByDriverToken(String driverToken);

    List<Shipment> findByStatusInOrderByIdDesc(Collection<Enums.ShipmentStatus> statuses);

    long countByStatusIn(Collection<Enums.ShipmentStatus> statuses);

    long countByPickupDate(LocalDate date);

    List<Shipment> findByPickupDateBetweenOrderByPickupDateAsc(LocalDate from, LocalDate to);
}
