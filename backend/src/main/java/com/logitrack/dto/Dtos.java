package com.logitrack.dto;

import com.logitrack.domain.Enums;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Request / response records used by the REST API. */
public final class Dtos {
    private Dtos() {}

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}

    public record LoginResponse(String token, String username, String fullName, String role) {}

    public record ChangePasswordRequest(@NotBlank String currentPassword, @NotBlank String newPassword) {}

    public record LocationUpdate(@NotNull Double latitude, @NotNull Double longitude, Double speed, Double accuracy) {}

    public record StatusUpdate(@NotNull Enums.ShipmentStatus status, String remarks, Double latitude, Double longitude) {}

    public record PaymentRequest(LocalDate paymentDate, @NotNull @Positive BigDecimal amount,
                                 Enums.PaymentMode mode, String reference, String remarks) {}

    /** Live position pushed over WebSocket. */
    public record LivePosition(Long shipmentId, String trackingNumber, String bookingNumber,
                               Double latitude, Double longitude, Double speed, LocalDateTime at,
                               Enums.ShipmentStatus status, boolean tripActive,
                               String vehicleNumber, String driverName, String clientName,
                               String fromPlace, String toPlace) {}

    public record EventView(Enums.ShipmentStatus status, String remarks, LocalDateTime eventTime) {}

    public record RoutePoint(double lat, double lng, LocalDateTime at) {}

    /** What a client sees on the public tracking page (no prices, no addresses). */
    public record TrackingView(String trackingNumber, String bookingNumber, Enums.ShipmentStatus status,
                               String fromPlace, Double fromLat, Double fromLng,
                               String toPlace, Double toLat, Double toLng,
                               Double currentLat, Double currentLng, Double currentSpeed,
                               LocalDateTime lastLocationAt, boolean tripActive,
                               String vehicleNumber, String vehicleType,
                               String driverName, String driverPhone,
                               String materialDescription, String quantity,
                               LocalDate pickupDate, LocalDate expectedDeliveryDate,
                               String clientName,
                               List<EventView> events, List<RoutePoint> route) {}

    /** Shown on the driver phone page. */
    public record DriverTripView(String bookingNumber, String trackingNumber, Enums.ShipmentStatus status,
                                 boolean tripActive, String fromPlace, String toPlace,
                                 String vehicleNumber, String driverName, String clientName,
                                 String clientPhone, String materialDescription, String quantity) {}

    public record PublicCompany(String companyName, String address, String phone, String email,
                                String website, String logoDataUrl) {}

    public record DashboardStats(long quotationsThisMonth, long pendingQuotations,
                                 long bookingsToday, long activeShipments, long inTransit,
                                 long deliveredThisMonth,
                                 BigDecimal revenueThisMonth, BigDecimal revenueToday,
                                 BigDecimal outstanding, long unpaidInvoices,
                                 List<MonthRevenue> last6Months) {}

    public record MonthRevenue(String month, BigDecimal amount) {}

    public record DriverLink(String token, String path) {}
}
