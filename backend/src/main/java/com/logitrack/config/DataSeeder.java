package com.logitrack.config;

import com.logitrack.domain.*;
import com.logitrack.repo.*;
import com.logitrack.service.SettingsService;
import com.logitrack.service.ShipmentService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Creates the default admin user, company settings, charge rates and (optionally) demo data on first start. */
@Component
public class DataSeeder implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final AppUserRepository users;
    private final ChargeRateRepository charges;
    private final ClientRepository clients;
    private final VehicleRepository vehicles;
    private final DriverRepository drivers;
    private final PlaceRepository places;
    private final SettingsService settings;
    private final ShipmentService shipments;
    private final PasswordEncoder encoder;
    private final boolean seedDemo;

    public DataSeeder(AppUserRepository users, ChargeRateRepository charges, ClientRepository clients,
                      VehicleRepository vehicles, DriverRepository drivers, PlaceRepository places,
                      SettingsService settings, ShipmentService shipments, PasswordEncoder encoder,
                      @Value("${app.seed-demo-data:true}") boolean seedDemo) {
        this.users = users;
        this.charges = charges;
        this.clients = clients;
        this.vehicles = vehicles;
        this.drivers = drivers;
        this.places = places;
        this.settings = settings;
        this.shipments = shipments;
        this.encoder = encoder;
        this.seedDemo = seedDemo;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (users.count() == 0) {
            AppUser admin = new AppUser();
            admin.setUsername("admin");
            admin.setFullName("Administrator");
            admin.setPassword(encoder.encode("admin123"));
            admin.setRole(Enums.Role.ADMIN);
            users.save(admin);
            log.warn("Created default user admin / admin123 - change this password after first login!");
        }
        settings.get();
        charge("TRANSPORT", "Transport Charge", "0");
        charge("LABOUR", "Labour Charge", "500");
        charge("PACKING", "Packing Charge", "750");
        charge("LOADING", "Loading Charge", "500");
        charge("UNLOADING", "Unloading Charge", "500");
        charge("TRACKING", "Tracking Charge", "200");

        if (seedDemo && clients.count() == 0) seedDemo();
    }

    private void charge(String code, String name, String amount) {
        if (charges.findByCodeIgnoreCase(code).isEmpty()) {
            ChargeRate c = new ChargeRate();
            c.setCode(code);
            c.setName(name);
            c.setDefaultAmount(new BigDecimal(amount));
            charges.save(c);
        }
    }

    private void seedDemo() {
        Client c1 = client("Sri Lakshmi Traders", "12, Big Bazaar Street", "Coimbatore", "Tamil Nadu", "9876500001");
        client("Annai Furniture Mart", "45, Anna Salai", "Chennai", "Tamil Nadu", "9876500002");
        client("Kerala Spices Export", "MG Road", "Kochi", "Kerala", "9876500003");

        Vehicle v1 = vehicle("TN38AB1234", "Tata 407", "2.5 Ton", "6500");
        Vehicle v2 = vehicle("TN66CD5678", "14 ft Eicher", "4 Ton", "9500");
        vehicle("TN01EF9012", "Tata Ace", "750 Kg", "3000");

        Driver d1 = driver("Murugan", "9000000001", "TN3820190001234", v1);
        driver("Senthil Kumar", "9000000002", "TN6620180005678", v2);

        place("Coimbatore", "Gandhipuram, Coimbatore", 11.0168, 76.9558);
        place("Chennai", "Koyambedu, Chennai", 13.0694, 80.1948);
        place("Madurai", "Mattuthavani, Madurai", 9.9450, 78.1563);
        place("Tiruppur", "Tiruppur Town", 11.1085, 77.3411);
        place("Salem", "Salem New Bus Stand", 11.6643, 78.1460);
        place("Kochi", "Edappally, Kochi", 10.0261, 76.3125);
        place("Bengaluru", "Electronic City, Bengaluru", 12.8452, 77.6602);

        Shipment s = new Shipment();
        s.setClient(c1);
        s.setDriver(d1);
        s.setVehicle(v1);
        s.setFromPlace("Coimbatore");
        s.setFromLat(11.0168);
        s.setFromLng(76.9558);
        s.setToPlace("Tiruppur");
        s.setToLat(11.1085);
        s.setToLng(77.3411);
        s.setMaterialDescription("Household goods - 40 boxes");
        s.setQuantity("40 boxes");
        s.setWeight("1.2 Ton");
        s.setPickupDate(LocalDate.now());
        s.setExpectedDeliveryDate(LocalDate.now().plusDays(1));
        Shipment created = shipments.create(s);
        log.info("Demo data created. Sample tracking number: {}", created.getTrackingNumber());
    }

    private Client client(String name, String address, String city, String state, String phone) {
        Client c = new Client();
        c.setName(name);
        c.setAddress(address);
        c.setCity(city);
        c.setState(state);
        c.setPhone(phone);
        return clients.save(c);
    }

    private Vehicle vehicle(String number, String type, String capacity, String rent) {
        Vehicle v = new Vehicle();
        v.setVehicleNumber(number);
        v.setVehicleType(type);
        v.setCapacity(capacity);
        v.setDefaultRent(new BigDecimal(rent));
        return vehicles.save(v);
    }

    private Driver driver(String name, String phone, String licence, Vehicle v) {
        Driver d = new Driver();
        d.setName(name);
        d.setPhone(phone);
        d.setLicenseNumber(licence);
        d.setVehicle(v);
        return drivers.save(d);
    }

    private void place(String name, String address, double lat, double lng) {
        Place p = new Place();
        p.setName(name);
        p.setAddress(address);
        p.setCity(name);
        p.setLatitude(lat);
        p.setLongitude(lng);
        places.save(p);
    }
}
