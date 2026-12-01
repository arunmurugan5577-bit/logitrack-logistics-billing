package com.logitrack.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** A booking / consignment that is transported and tracked live. */
@Entity
@Table(name = "shipments")
@Getter
@Setter
public class Shipment extends BaseEntity {
    @Column(unique = true)
    private String bookingNumber;
    /** Public number given to the client for live tracking. */
    @Column(unique = true)
    private String trackingNumber;
    /** Secret token used in the driver GPS link (no login needed for drivers). */
    @JsonIgnore
    @Column(unique = true)
    private String driverToken;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    private Client client;

    @ManyToOne(fetch = FetchType.EAGER)
    private Quotation quotation;

    private String fromPlace;
    private Double fromLat;
    private Double fromLng;
    private String toPlace;
    private Double toLat;
    private Double toLng;

    @ManyToOne(fetch = FetchType.EAGER)
    private Vehicle vehicle;
    @ManyToOne(fetch = FetchType.EAGER)
    private Driver driver;

    @Column(length = 1000)
    private String materialDescription;
    private String quantity;
    private String weight;

    private LocalDate pickupDate;
    private LocalDate expectedDeliveryDate;

    @Enumerated(EnumType.STRING)
    private Enums.ShipmentStatus status = Enums.ShipmentStatus.BOOKED;

    /* Live tracking state */
    private Double currentLat;
    private Double currentLng;
    private Double currentSpeed;
    private LocalDateTime lastLocationAt;
    private boolean tripActive;

    @Column(length = 1000)
    private String notes;
}
