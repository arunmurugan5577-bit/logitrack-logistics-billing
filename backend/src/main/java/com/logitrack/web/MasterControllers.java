package com.logitrack.web;

import com.logitrack.domain.*;
import com.logitrack.repo.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for all master (setup) tables. */
public final class MasterControllers {
    private MasterControllers() {}

    @RestController
    @RequestMapping("/api/clients")
    public static class ClientController extends CrudController<Client> {
        public ClientController(ClientRepository repo) {
            super(repo, "Client");
        }
    }

    @RestController
    @RequestMapping("/api/vehicles")
    public static class VehicleController extends CrudController<Vehicle> {
        public VehicleController(VehicleRepository repo) {
            super(repo, "Vehicle");
        }

        @Override
        protected void beforeSave(Vehicle v, Vehicle existing) {
            if (v.getVehicleNumber() != null) v.setVehicleNumber(v.getVehicleNumber().trim().toUpperCase());
        }
    }

    @RestController
    @RequestMapping("/api/drivers")
    public static class DriverController extends CrudController<Driver> {
        private final VehicleRepository vehicles;

        public DriverController(DriverRepository repo, VehicleRepository vehicles) {
            super(repo, "Driver");
            this.vehicles = vehicles;
        }

        @Override
        protected void beforeSave(Driver d, Driver existing) {
            d.setVehicle(d.getVehicle() != null && d.getVehicle().getId() != null
                    ? vehicles.findById(d.getVehicle().getId()).orElseThrow(() -> ApiException.notFound("Vehicle"))
                    : null);
        }
    }

    @RestController
    @RequestMapping("/api/places")
    public static class PlaceController extends CrudController<Place> {
        public PlaceController(PlaceRepository repo) {
            super(repo, "Place");
        }
    }

    @RestController
    @RequestMapping("/api/charges")
    public static class ChargeRateController extends CrudController<ChargeRate> {
        public ChargeRateController(ChargeRateRepository repo) {
            super(repo, "Charge");
        }

        @Override
        protected void beforeSave(ChargeRate c, ChargeRate existing) {
            if (c.getCode() != null) c.setCode(c.getCode().trim().toUpperCase());
        }
    }

    @RestController
    @RequestMapping("/api/users")
    public static class UserController extends CrudController<AppUser> {
        private final PasswordEncoder encoder;

        public UserController(AppUserRepository repo, PasswordEncoder encoder) {
            super(repo, "User");
            this.encoder = encoder;
        }

        @Override
        protected void beforeSave(AppUser u, AppUser existing) {
            u.setUsername(u.getUsername().trim().toLowerCase());
            if (u.getPassword() == null || u.getPassword().isBlank()) {
                if (existing == null) throw ApiException.bad("Password is required for a new user");
                u.setPassword(existing.getPassword());
            } else {
                if (u.getPassword().length() < 6) throw ApiException.bad("Password must be at least 6 characters");
                u.setPassword(encoder.encode(u.getPassword()));
            }
        }
    }
}
