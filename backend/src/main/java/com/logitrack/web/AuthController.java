package com.logitrack.web;

import com.logitrack.domain.AppUser;
import com.logitrack.dto.Dtos.ChangePasswordRequest;
import com.logitrack.dto.Dtos.LoginRequest;
import com.logitrack.dto.Dtos.LoginResponse;
import com.logitrack.repo.AppUserRepository;
import com.logitrack.security.TokenService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AppUserRepository users;
    private final PasswordEncoder encoder;
    private final TokenService tokens;

    public AuthController(AppUserRepository users, PasswordEncoder encoder, TokenService tokens) {
        this.users = users;
        this.encoder = encoder;
        this.tokens = tokens;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        AppUser u = users.findByUsernameIgnoreCase(req.username().trim())
                .filter(AppUser::isActive)
                .filter(x -> encoder.matches(req.password(), x.getPassword()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid username or password"));
        return new LoginResponse(tokens.createToken(u), u.getUsername(), u.getFullName(), u.getRole().name());
    }

    @GetMapping("/me")
    public AppUser me(Authentication auth) {
        return users.findByUsernameIgnoreCase(auth.getName()).orElseThrow(() -> ApiException.notFound("User"));
    }

    @PostMapping("/change-password")
    public ResponseEntity<Void> changePassword(Authentication auth, @Valid @RequestBody ChangePasswordRequest req) {
        AppUser u = me(auth);
        if (!encoder.matches(req.currentPassword(), u.getPassword())) throw ApiException.bad("Current password is wrong");
        if (req.newPassword().length() < 6) throw ApiException.bad("New password must be at least 6 characters");
        u.setPassword(encoder.encode(req.newPassword()));
        users.save(u);
        return ResponseEntity.noContent().build();
    }
}
