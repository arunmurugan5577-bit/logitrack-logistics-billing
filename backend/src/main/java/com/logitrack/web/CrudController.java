package com.logitrack.web;

import com.logitrack.domain.BaseEntity;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Simple list / get / create / update / delete for master tables. */
public abstract class CrudController<T extends BaseEntity> {
    protected final JpaRepository<T, Long> repo;
    private final String name;

    protected CrudController(JpaRepository<T, Long> repo, String name) {
        this.repo = repo;
        this.name = name;
    }

    /** Hook to resolve references or validate before saving. */
    protected void beforeSave(T entity, T existing) {}

    @GetMapping
    public List<T> list() {
        return repo.findAll(Sort.by(Sort.Direction.DESC, "id"));
    }

    @GetMapping("/{id}")
    public T get(@PathVariable Long id) {
        return repo.findById(id).orElseThrow(() -> ApiException.notFound(name));
    }

    @PostMapping
    @Transactional
    public T create(@Valid @RequestBody T entity) {
        entity.setId(null);
        beforeSave(entity, null);
        return repo.save(entity);
    }

    @PutMapping("/{id}")
    @Transactional
    public T update(@PathVariable Long id, @Valid @RequestBody T entity) {
        T existing = get(id);
        entity.setId(id);
        entity.setCreatedAt(existing.getCreatedAt());
        beforeSave(entity, existing);
        return repo.save(entity);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        repo.delete(get(id));
        repo.flush();
        return ResponseEntity.noContent().build();
    }
}
