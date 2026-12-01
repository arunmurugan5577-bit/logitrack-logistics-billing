package com.logitrack.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/** Status timeline entry for a shipment (Booked, Packed, Loaded and so on). */
@Entity
@Table(name = "shipment_events")
@Getter
@Setter
public class ShipmentEvent extends BaseEntity {
    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Shipment shipment;

    @Enumerated(EnumType.STRING)
    private Enums.ShipmentStatus status;
    private String remarks;
    private LocalDateTime eventTime;
    private Double latitude;
    private Double longitude;
}
