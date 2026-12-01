package com.logitrack.config;

import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class DatabaseUrlEnvironmentPostProcessorTest {

    @Test
    void convertsNeonStyleUrl() {
        Map<String, Object> p = DatabaseUrlEnvironmentPostProcessor.toDataSourceProperties(
                "postgresql://app_user:p%40ss%3Aword@ep-cool-1234.ap-southeast-1.aws.neon.tech/logitrack?sslmode=require&channel_binding=require");
        assertThat(p.get("spring.datasource.url"))
                .isEqualTo("jdbc:postgresql://ep-cool-1234.ap-southeast-1.aws.neon.tech/logitrack?sslmode=require&channel_binding=require");
        assertThat(p.get("spring.datasource.username")).isEqualTo("app_user");
        assertThat(p.get("spring.datasource.password")).isEqualTo("p@ss:word");
    }

    @Test
    void keepsPortAndAcceptsPostgresScheme() {
        Map<String, Object> p = DatabaseUrlEnvironmentPostProcessor.toDataSourceProperties("postgres://u:pw@db.local:6543/app");
        assertThat(p.get("spring.datasource.url")).isEqualTo("jdbc:postgresql://db.local:6543/app");
        assertThat(p.get("spring.datasource.password")).isEqualTo("pw");
    }

    @Test
    void ignoresJdbcUrls() {
        assertThat(DatabaseUrlEnvironmentPostProcessor.toDataSourceProperties("jdbc:postgresql://x/y")).isEmpty();
    }
}
