package com.logitrack.service;

import com.logitrack.domain.*;
import com.logitrack.dto.Dtos;
import com.logitrack.dto.Dtos.*;
import com.logitrack.repo.*;
import com.logitrack.web.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;

@Service
public class ShipmentService {
    public static final EnumSet<Enums.ShipmentStatus> ACTIVE = EnumSet.of(
            Enums.ShipmentStatus.BOOKED, Enums.ShipmentStatus.PACKED, Enums.ShipmentStatus.LOADED,
            Enums.ShipmentStatus.IN_TRANSIT, Enums.ShipmentStatus.UNLOADED);
    private static final EnumSet<Enums.ShipmentStatus> CLOSED = EnumSet.of(
            Enums.ShipmentStatus.DELIVERED, Enums.ShipmentStatus.CANCELLED);
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom random = new SecureRandom();

    private final ShipmentRepository repo;
    private final ShipmentEventRepository events;
    private final LocationPingRepository pings;
    private final ClientRepository clients;
    private final VehicleRepository vehicles;
    private final DriverRepository drivers;
    private final InvoiceRepository invoices;
    private final SequenceService sequences;
    private final TrackingBroadcaster broadcaster;

    public ShipmentService(ShipmentRepository repo, ShipmentEventRepository events, LocationPingRepository pings,
                           ClientRepository clients, VehicleRepository vehicles, DriverRepository drivers,
                           InvoiceRepository invoices, SequenceService sequences, TrackingBroadcaster broadcaster) {
        this.repo = repo;
        this.events = events;
        this.pings = pings;
        this.clients = clients;
        this.vehicles = vehicles;
        this.drivers = drivers;
        this.invoices = invoices;
        this.sequences = sequences;
        this.broadcaster = broadcaster;
    }

    public List<Shipment> list() {
        return repo.findAllByOrderByIdDesc();
    }

    public Shipment get(Long id) {
        return repo.findById(id).orElseThrow(() -> ApiException.notFound("Shipment"));
    }

    public Shipment byToken(String token) {
        return repo.findByDriverToken(token).orElseThrow(() -> ApiException.notFound("Trip"));
    }

    public Shipment byTracking(String trackingNumber) {
        return repo.findByTrackingNumberIgnoreCase(trackingNumber.trim())
                .orElseThrow(() -> ApiException.notFound("Shipment with this tracking number"));
    }

    private void resolveRefs(Shipment target, Shipment source) {
        if (source.getClient() == null || source.getClient().getId() == null) throw ApiException.bad("Please select a client");
        target.setClient(clients.findById(source.getClient().getId()).orElseThrow(() -> ApiException.notFound("Client")));
        target.setDriver(source.getDriver() != null && source.getDriver().getId() != null
                ? drivers.findById(source.getDriver().getId()).orElseThrow(() -> ApiException.notFound("Driver")) : null);
        target.setVehicle(source.getVehicle() != null && source.getVehicle().getId() != null
                ? vehicles.findById(source.getVehicle().getId()).orElseThrow(() -> ApiException.notFound("Vehicle")) : null);
        if (target.getVehicle() == null && target.getDriver() != null) {
            target.setVehicle(target.getDriver().getVehicle());
        }
    }

    private void copyEditable(Shipment target, Shipment s) {
        target.setFromPlace(s.getFromPlace());
        target.setFromLat(s.getFromLat());
        target.setFromLng(s.getFromLng());
        target.setToPlace(s.getToPlace());
        target.setToLat(s.getToLat());
        target.setToLng(s.getToLng());
        target.setMaterialDescription(s.getMaterialDescription());
        target.setQuantity(s.getQuantity());
        target.setWeight(s.getWeight());
        target.setPickupDate(s.getPickupDate());
        target.setExpectedDeliveryDate(s.getExpectedDeliveryDate());
        target.setNotes(s.getNotes());
    }

    @Transactional
    public Shipment create(Shipment s) {
        Shipment n = new Shipment();
        resolveRefs(n, s);
        copyEditable(n, s);
        n.setQuotation(s.getQuotation());
        if (n.getPickupDate() == null) n.setPickupDate(LocalDate.now());
        n.setBookingNumber(sequences.next("BK"));
        n.setTrackingNumber(newTrackingNumber());
        n.setDriverToken(UUID.randomUUID().toString().replace("-", ""));
        n.setStatus(Enums.ShipmentStatus.BOOKED);
        n = repo.save(n);
        addEvent(n, Enums.ShipmentStatus.BOOKED, "Booking created", null, null);
        return n;
    }

    @Transactional
    public Shipment update(Long id, Shipment s) {
        Shipment existing = get(id);
        resolveRefs(existing, s);
        copyEditable(existing, s);
        return repo.save(existing);
    }

    @Transactional
    public void delete(Long id) {
        Shipment s = get(id);
        if (!invoices.findByShipmentId(id).isEmpty()) {
            throw ApiException.bad("This shipment has an invoice. Cancel or delete the invoice first.");
        }
        events.deleteAll(events.findByShipmentIdOrderByEventTimeAsc(id));
        pings.deleteAll(pings.findByShipmentIdOrderByRecordedAtAsc(id));
        repo.delete(s);
    }

    private String newTrackingNumber() {
        for (int attempt = 0; attempt < 20; attempt++) {
            StringBuilder sb = new StringBuilder("TRK");
            for (int i = 0; i < 8; i++) sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
            String candidate = sb.toString();
            if (repo.findByTrackingNumberIgnoreCase(candidate).isEmpty()) return candidate;
        }
        throw new IllegalStateException("Could not generate a unique tracking number");
    }

    private void addEvent(Shipment s, Enums.ShipmentStatus status, String remarks, Double lat, Double lng) {
        ShipmentEvent e = new ShipmentEvent();
        e.setShipment(s);
        e.setStatus(status);
        e.setRemarks(remarks);
        e.setEventTime(LocalDateTime.now());
        e.setLatitude(lat != null ? lat : s.getCurrentLat());
        e.setLongitude(lng != null ? lng : s.getCurrentLng());
        events.save(e);
    }

    @Transactional
    public Shipment updateStatus(Long id, StatusUpdate update) {
        return applyStatus(get(id), update);
    }

    @Transactional
    public Shipment applyStatus(Shipment s, StatusUpdate update) {
        if (CLOSED.contains(s.getStatus()) && update.status() != s.getStatus()) {
            throw ApiException.bad("Shipment is already " + s.getStatus());
        }
        s.setStatus(update.status());
        if (update.status() == Enums.ShipmentStatus.IN_TRANSIT) {
            s.setTripActive(true);
        } else if (CLOSED.contains(update.status()) || update.status() == Enums.ShipmentStatus.UNLOADED) {
            s.setTripActive(false);
        }
        if (update.latitude() != null && update.longitude() != null) {
            s.setCurrentLat(update.latitude());
            s.setCurrentLng(update.longitude());
            s.setLastLocationAt(LocalDateTime.now());
        }
        s = repo.save(s);
        String remarks = update.remarks() == null || update.remarks().isBlank() ? label(update.status()) : update.remarks();
        addEvent(s, update.status(), remarks, update.latitude(), update.longitude());
        broadcaster.publish(toLive(s));
        return s;
    }

    @Transactional
    public Shipment startTrip(Shipment s) {
        if (CLOSED.contains(s.getStatus())) throw ApiException.bad("Shipment is already " + s.getStatus());
        if (s.getStatus() != Enums.ShipmentStatus.IN_TRANSIT) {
            return applyStatus(s, new StatusUpdate(Enums.ShipmentStatus.IN_TRANSIT, "Trip started", null, null));
        }
        s.setTripActive(true);
        s = repo.save(s);
        broadcaster.publish(toLive(s));
        return s;
    }

    @Transactional
    public Shipment stopTrip(Shipment s) {
        s.setTripActive(false);
        s = repo.save(s);
        broadcaster.publish(toLive(s));
        return s;
    }

    @Transactional
    public Shipment recordLocation(Shipment s, LocationUpdate loc) {
        if (CLOSED.contains(s.getStatus())) throw ApiException.bad("Trip is closed (" + s.getStatus() + ")");
        LocalDateTime now = LocalDateTime.now();
        LocationPing p = new LocationPing();
        p.setShipment(s);
        p.setLatitude(loc.latitude());
        p.setLongitude(loc.longitude());
        p.setSpeed(loc.speed());
        p.setAccuracy(loc.accuracy());
        p.setRecordedAt(now);
        pings.save(p);
        s.setCurrentLat(loc.latitude());
        s.setCurrentLng(loc.longitude());
        s.setCurrentSpeed(loc.speed());
        s.setLastLocationAt(now);
        s = repo.save(s);
        broadcaster.publish(toLive(s));
        return s;
    }

    public List<ShipmentEvent> events(Long shipmentId) {
        return events.findByShipmentIdOrderByEventTimeAsc(shipmentId);
    }

    public List<RoutePoint> route(Long shipmentId) {
        return pings.findByShipmentIdOrderByRecordedAtAsc(shipmentId).stream()
                .map(p -> new RoutePoint(p.getLatitude(), p.getLongitude(), p.getRecordedAt())).toList();
    }

    public List<LivePosition> activeFleet() {
        return repo.findByStatusInOrderByIdDesc(ACTIVE).stream().map(this::toLive).toList();
    }

    public LivePosition toLive(Shipment s) {
        return new LivePosition(s.getId(), s.getTrackingNumber(), s.getBookingNumber(),
                s.getCurrentLat(), s.getCurrentLng(), s.getCurrentSpeed(), s.getLastLocationAt(),
                s.getStatus(), s.isTripActive(),
                s.getVehicle() != null ? s.getVehicle().getVehicleNumber() : null,
                s.getDriver() != null ? s.getDriver().getName() : null,
                s.getClient() != null ? s.getClient().getName() : null,
                s.getFromPlace(), s.getToPlace());
    }

    public TrackingView trackingView(String trackingNumber) {
        Shipment s = byTracking(trackingNumber);
        List<EventView> ev = events(s.getId()).stream()
                .map(e -> new EventView(e.getStatus(), e.getRemarks(), e.getEventTime())).toList();
        return new TrackingView(s.getTrackingNumber(), s.getBookingNumber(), s.getStatus(),
                s.getFromPlace(), s.getFromLat(), s.getFromLng(), s.getToPlace(), s.getToLat(), s.getToLng(),
                s.getCurrentLat(), s.getCurrentLng(), s.getCurrentSpeed(), s.getLastLocationAt(), s.isTripActive(),
                s.getVehicle() != null ? s.getVehicle().getVehicleNumber() : null,
                s.getVehicle() != null ? s.getVehicle().getVehicleType() : null,
                s.getDriver() != null ? s.getDriver().getName() : null,
                s.getDriver() != null ? s.getDriver().getPhone() : null,
                s.getMaterialDescription(), s.getQuantity(), s.getPickupDate(), s.getExpectedDeliveryDate(),
                s.getClient() != null ? s.getClient().getName() : null,
                ev, route(s.getId()));
    }

    public DriverTripView driverView(Shipment s) {
        return new DriverTripView(s.getBookingNumber(), s.getTrackingNumber(), s.getStatus(), s.isTripActive(),
                s.getFromPlace(), s.getToPlace(),
                s.getVehicle() != null ? s.getVehicle().getVehicleNumber() : null,
                s.getDriver() != null ? s.getDriver().getName() : null,
                s.getClient() != null ? s.getClient().getName() : null,
                s.getClient() != null ? s.getClient().getPhone() : null,
                s.getMaterialDescription(), s.getQuantity());
    }

    public Dtos.DriverLink driverLink(Long id) {
        Shipment s = get(id);
        return new Dtos.DriverLink(s.getDriverToken(), "/driver/" + s.getDriverToken());
    }

    public static String label(Enums.ShipmentStatus st) {
        return switch (st) {
            case BOOKED -> "Booking confirmed";
            case PACKED -> "Material packed";
            case LOADED -> "Loaded into vehicle";
            case IN_TRANSIT -> "In transit";
            case UNLOADED -> "Unloaded at destination";
            case DELIVERED -> "Delivered";
            case CANCELLED -> "Cancelled";
        };
    }
}
