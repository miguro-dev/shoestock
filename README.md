# Documentación Técnica — Sistema POS para Calzado

**Versión:** 1.0
**Estado:** En construcción

## Tabla de Contenido

1. [Resumen](#1-resumen)
2. [Decisiones de Diseño](#2-decisiones-de-diseño)
3. [Requisitos Funcionales](#3-requisitos-funcionales)
4. [Diagrama Entidad-Relación](#4-diagrama-entidad-relación)
5. [Diccionario de Datos](#5-diccionario-de-datos)
6. [Script DDL](#6-script-ddl)
7. [Integración Frontend ↔ Backend](#7-integración-frontend--backend)

---

## 1. Resumen

Este documento es la fuente única de verdad del modelo de datos y las reglas de negocio del sistema POS (punto de venta) para una tienda de calzado. Cubre catálogo, inventario, ventas, devoluciones, caja y seguridad.

**Convenciones del proyecto:**
- Nombres de entidades y campos en inglés (consistencia con ORM/código).
- Todo timestamp usa `TIMESTAMP DEFAULT CURRENT_TIMESTAMP`.
- Ningún registro con historial (ventas, movimientos de caja) se borra físicamente — siempre se desactiva (`is_active = FALSE`).

---

## 2. Decisiones de Diseño

Estas son las decisiones estructurales clave del modelo, con su justificación. Sirven como referencia rápida para entender *por qué* el esquema está armado así.

### 2.1 Catálogo en 3 niveles

El catálogo no es una tabla plana de "productos" — se modela en 3 niveles porque así se vende el calzado en la tienda:

| Nivel | Entidad | Representa | Ejemplo |
|---|---|---|---|
| 1 | `products` | Modelo/referencia general | *Air Runner 2000* |
| 2 | `product_variants` | Un color de ese modelo | *Air Runner 2000 – Negro/Rojo* |
| 3 | `product_items` | Una talla específica de ese color (la unidad física en stock) | *Air Runner 2000 – Negro/Rojo – Talla 25.5* |

`product_items` es la unidad realmente vendible: tiene `barcode` único, `stock` propio y precio propio (ver 2.2). Todo lo demás (ventas, devoluciones) referencia siempre este nivel, nunca `products` directamente.

### 2.2 Precio a nivel de talla, no de modelo

**Requisito:** en calzado infantil, el precio puede variar según la talla dentro del mismo modelo y color (una talla 24 puede costar menos que una talla 32).

**Decisión:** `purchase_price` y `sale_price` viven en `product_items` (nivel 3), no en `products` (nivel 1).

**Por qué:** si el precio se quedara en `products` con un "override" opcional por talla, cada consulta (catálogo, carrito, checkout, reportes) tendría que decidir cuál de las dos columnas usar. Al vivir el precio únicamente en `product_items`, hay una sola fuente de verdad y cero lógica condicional.

Para el caso simple donde todas las tallas tienen el mismo precio, el formulario de registro ofrece el control "Mismo precio para todas las tallas" a nivel de modelo: escribe el valor una sola vez y lo propaga a todas las tallas de todos los colores. Esto es solo un atajo de entrada — el front siempre envía el `purchase_price` y `sale_price` de cada talla individualmente en el payload.

### 2.3 Congelamiento de precio en cada venta

`sale_details` guarda una copia (`snapshot`) de `unit_price` y `purchase_price` al momento de la venta. Así, si el precio del producto cambia después, el historial de ventas y márgenes pasados no se altera.

### 2.4 Desactivar en vez de borrar

`users`, `products` y similares usan `is_active` en lugar de borrado físico. Esto preserva la trazabilidad de ventas, devoluciones y auditorías de caja incluso si un producto o usuario deja de estar en uso.

---

## 3. Requisitos Funcionales

### 3.1 Seguridad y Roles

- Dos roles: `ADMIN` (acceso total) y `SELLER` (checkout, carrito, devoluciones — sin ver `purchase_price` ni gestionar usuarios).
- `password_hash` almacena únicamente un hash con salt (bcrypt/argon2). Nunca se guarda ni se loguea la contraseña en texto plano.
- Los usuarios con historial de ventas no se eliminan; se desactivan con `is_active = FALSE`.

### 3.2 Catálogo e Inventario

- Las fotos se capturan **por color** (`product_variants.image_url`), vía cámara o galería. Son opcionales para permitir cargar el catálogo antes de tener las fotos.
- Cada `product_item` tiene un `barcode` único. Escanearlo debe resolver de inmediato modelo, color, talla y precio.
- El stock baja automáticamente al completar una venta. El front no debe permitir agregar al carrito más unidades de las disponibles. El stock nunca puede ser negativo.

### 3.3 Checkout y Ventas

- Subtotal de línea = `quantity * unit_price` (se calcula al vuelo, no se guarda).
- Subtotal de venta = suma de subtotales de línea. Descuento es un monto plano: `total = subtotal - discount`.
- Al procesar una venta, se congela el precio actual (`sale_price` → `unit_price`, `purchase_price` → `purchase_price`) en `sale_details`.
- Toda venta queda ligada al `user_id` del vendedor que la procesó.
- Toda venta requiere un `payment_method_id` válido y genera automáticamente un movimiento `INCOME` en caja.

### 3.4 Devoluciones y Cambios

- Una devolución nunca modifica ni borra la venta original.
- Devolver un ítem incrementa el `stock` del `product_item` correspondiente.
- Toda devolución requiere `reason` (ej. *"Cambio de talla"*, *"Defectuoso"*) y el `user_id` de quien la procesó.

### 3.5 Caja y Cierres

- `cash_movements` registra depósitos/retiros manuales (`INCOME`/`EXPENSE`) y el flujo automático de ventas, siempre atribuido a un `user_id`.
- El cierre diario se calcula filtrando `cash_movements` por rango de fecha, método de pago y, opcionalmente, por vendedor.

---

## 4. Diagrama Entidad-Relación

```
+------------------+        +------------------------+
|      ROLES       |        |         USERS          |
+------------------+        +------------------------+
| id (PK)          |<-------| role_id (FK)           |
| name (ADMIN/     |        | id (PK)                |
|       SELLER)    |        | username (UNIQUE)      |
+------------------+        | full_name              |
                            | password_hash          |
                            | is_active              |
                            | created_at             |
                            +------------------------+
                                   ^      ^      ^
                                   |      |      |    (user_id FK en las 3 tablas de abajo)
                                   |      |      |
+------------------+       +------------------------+       +-------------------------+       +----------------------------+
|    CATEGORIES    |       |        PRODUCTS        |       |     PRODUCT_VARIANTS    |       |       PRODUCT_ITEMS        |
+------------------+       |    (Nivel 1: Modelo)   |       |    (Nivel 2: Color)     |       |      (Nivel 3: Talla)      |
| id (PK)          |<------| id (PK)                |<------| id (PK)                 |<------| id (PK)                    |
| name             |       | category_id (FK)       |       | product_id (FK)         |       | product_variant_id (FK)    |
+------------------+       | name                   |       | color                   |       | size                       |
                           | is_active              |       | image_url (NULLABLE)    |       | barcode (UNIQUE)           |
                           +------------------------+       +-------------------------+       | purchase_price             |
                                                                                              | sale_price                 |
                                                                                              | stock [CHECK >= 0]         |
                                                                                              +----------------------------+
                                                                                                            ^
                                                                                                            |
+------------------+       +------------------------+       +-------------------------+                     |
| PAYMENT_METHODS  |       |         SALES          |       |       SALE_DETAILS      |                     |
+------------------+       +------------------------+       +-------------------------+                     |
| id (PK)          |<------| id (PK)                |<------| id (PK)                 |                     |
| name             |       | user_id (FK -> USERS)  |       | sale_id (FK)            |                     |
+------------------+       | payment_method_id (FK) |       | product_item_id (FK)    |---------------------+
                           | subtotal               |       | quantity                |
                           | discount               |       | unit_price              |
                           | total                  |       | purchase_price          |
                           | created_at [INDEX]     |       +-------------------------+
                           +------------------------+                    ^
                                    ^                                    |
                                    |                                    |
+--------------------------+        |               +---------------------------+
|     CASH_MOVEMENTS       |        |               |       RETURN_DETAILS      |
+--------------------------+        |               +---------------------------+
| id (PK)                  |        |               | id (PK)                   |
| type ('INCOME'/'EXPENSE')|        |               | sale_detail_id (FK)       |
| amount                   |        |               | returned_product_item_id  |
| payment_method_id (FK)   |        |               | quantity                  |
| reason                   |        |               | reason                    |
| sale_id (FK, NULLABLE)---+--------+               | user_id (FK -> USERS)     |
| user_id (FK -> USERS)    |                        | created_at                |
| created_at [INDEX]       |                        +---------------------------+
+--------------------------+
```

---

## 5. Diccionario de Datos

### `roles`
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | Identificador único del rol. |
| `name` | VARCHAR(20) | NOT NULL, UNIQUE, CHECK (`ADMIN`/`SELLER`) | Nombre del rol. |

### `users`
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | Identificador único del usuario. |
| `role_id` | INT | FK (`roles.id`), INDEX | Rol asignado. |
| `username` | VARCHAR(50) | NOT NULL, UNIQUE | Usuario de login. |
| `full_name` | VARCHAR(150) | NOT NULL | Nombre completo. |
| `password_hash` | VARCHAR(255) | NOT NULL | Hash con salt (bcrypt/argon2). |
| `is_active` | BOOLEAN | DEFAULT TRUE | Habilita/deshabilita el login. |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Fecha de creación. |

### `categories`
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | Identificador único. |
| `name` | VARCHAR(100) | NOT NULL | Nombre (ej. *Tenis, Sandalias, Botas*). |

### `products` (Nivel 1 — Modelo)
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | Identificador único del modelo. |
| `category_id` | INT | FK (`categories.id`), INDEX | Categoría asociada. |
| `name` | VARCHAR(150) | NOT NULL | Nombre del modelo (ej. *Air Runner 2000*). |
| `is_active` | BOOLEAN | DEFAULT TRUE | Estado del modelo. |

### `product_variants` (Nivel 2 — Color)
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | Identificador único de la variante. |
| `product_id` | INT | FK (`products.id`), INDEX | Modelo al que pertenece. |
| `color` | VARCHAR(50) | NOT NULL | Color (ej. *Negro/Rojo*). Único junto con `product_id`. |
| `image_url` | VARCHAR(500) | NULL | Ruta/URL de la foto de este color. |

### `product_items` (Nivel 3 — Talla)
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | Identificador único del ítem físico. |
| `product_variant_id` | INT | FK (`product_variants.id`), INDEX | Variante de color asociada. |
| `size` | VARCHAR(10) | NOT NULL | Talla (ej. *25.5, 38, 9.5*). |
| `barcode` | VARCHAR(50) | UNIQUE, NOT NULL | Código de barras por talla. |
| `purchase_price` | DECIMAL(10,2) | NOT NULL, CHECK (> 0) | Costo de adquisición de esta talla. |
| `sale_price` | DECIMAL(10,2) | NOT NULL, CHECK (> 0) | Precio de venta de esta talla. Fuente única de verdad para cualquier consulta de precio. |
| `stock` | INT | NOT NULL, DEFAULT 0, CHECK (>= 0) | Cantidad disponible. |

### `payment_methods`
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | Identificador único. |
| `name` | VARCHAR(50) | NOT NULL | Nombre (ej. *Efectivo, Débito, Crédito, Transferencia*). |

### `sales`
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | ID del ticket de venta. |
| `user_id` | INT | FK (`users.id`), INDEX | Vendedor que procesó la venta. |
| `payment_method_id` | INT | FK (`payment_methods.id`) | Método de pago principal. |
| `subtotal` | DECIMAL(10,2) | NOT NULL | Suma bruta antes de descuento. |
| `discount` | DECIMAL(10,2) | DEFAULT 0.00 | Monto plano descontado. |
| `total` | DECIMAL(10,2) | NOT NULL | Total neto (`subtotal - discount`). |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP, INDEX | Fecha/hora de la venta. |

### `sale_details`
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | Identificador único de línea. |
| `sale_id` | INT | FK (`sales.id`), INDEX | Venta asociada. |
| `product_item_id` | INT | FK (`product_items.id`), INDEX | Talla específica vendida. |
| `quantity` | INT | NOT NULL, DEFAULT 1 | Unidades vendidas. |
| `unit_price` | DECIMAL(10,2) | NOT NULL | Precio de venta congelado al momento de la transacción. |
| `purchase_price` | DECIMAL(10,2) | NOT NULL | Costo congelado al momento de la transacción (para calcular margen). |

### `return_details`
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | Identificador único de la devolución. |
| `sale_detail_id` | INT | FK (`sale_details.id`), INDEX | Línea de venta original. |
| `returned_product_item_id` | INT | FK (`product_items.id`), INDEX | Ítem físico que reingresa a stock. |
| `user_id` | INT | FK (`users.id`), INDEX | Quien procesó la devolución. |
| `quantity` | INT | NOT NULL, DEFAULT 1 | Unidades devueltas. |
| `reason` | VARCHAR(255) | NOT NULL | Motivo de la devolución/cambio. |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Fecha/hora de la devolución. |

### `cash_movements`
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | INT | PK, Auto Increment | Identificador único del movimiento. |
| `type` | VARCHAR(10) | NOT NULL, CHECK (`INCOME`/`EXPENSE`) | Dirección del flujo. |
| `amount` | DECIMAL(10,2) | NOT NULL | Monto del movimiento. |
| `payment_method_id` | INT | FK (`payment_methods.id`), INDEX | Canal de pago. |
| `user_id` | INT | FK (`users.id`), INDEX | Quien registró el movimiento. |
| `reason` | VARCHAR(255) | NOT NULL | Descripción (ej. *Venta #1002*, *Reembolso*). |
| `sale_id` | INT | NULLABLE, FK (`sales.id`), INDEX | Venta asociada, si aplica. |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP, INDEX | Fecha/hora del movimiento. |

---

## 6. Script DDL

```sql
-- Seguridad y Roles
CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(20) NOT NULL UNIQUE,
    CONSTRAINT chk_role_name CHECK (name IN ('ADMIN', 'SELLER'))
);

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role_id INT NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id)
);

-- Categorías y Catálogo (3 niveles)
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL
);

CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    name VARCHAR(150) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE product_variants (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    color VARCHAR(50) NOT NULL,
    image_url VARCHAR(500) NULL,
    CONSTRAINT uq_product_color UNIQUE (product_id, color),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE product_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_variant_id INT NOT NULL,
    size VARCHAR(10) NOT NULL,
    barcode VARCHAR(50) UNIQUE NOT NULL,
    purchase_price DECIMAL(10,2) NOT NULL,
    sale_price DECIMAL(10,2) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    CONSTRAINT chk_stock_non_negative CHECK (stock >= 0),
    CONSTRAINT chk_item_purchase_price_positive CHECK (purchase_price > 0),
    CONSTRAINT chk_item_sale_price_positive CHECK (sale_price > 0),
    FOREIGN KEY (product_variant_id) REFERENCES product_variants(id)
);

-- Ventas y Métodos de Pago
CREATE TABLE payment_methods (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL
);

CREATE TABLE sales (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    payment_method_id INT NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    discount DECIMAL(10,2) DEFAULT 0.00,
    total DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id)
);

CREATE TABLE sale_details (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sale_id INT NOT NULL,
    product_item_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL,
    purchase_price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (sale_id) REFERENCES sales(id),
    FOREIGN KEY (product_item_id) REFERENCES product_items(id)
);

-- Devoluciones y Movimientos de Caja
CREATE TABLE return_details (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sale_detail_id INT NOT NULL,
    returned_product_item_id INT NOT NULL,
    user_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    reason VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sale_detail_id) REFERENCES sale_details(id),
    FOREIGN KEY (returned_product_item_id) REFERENCES product_items(id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE cash_movements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    type VARCHAR(10) NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
    amount DECIMAL(10,2) NOT NULL,
    payment_method_id INT NOT NULL,
    user_id INT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    sale_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE SET NULL
);

-- Índices de rendimiento
CREATE INDEX idx_users_role ON users(role_id);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_product_variants_product ON product_variants(product_id);
CREATE INDEX idx_product_items_variant ON product_items(product_variant_id);
CREATE INDEX idx_sales_created_at ON sales(created_at);
CREATE INDEX idx_sales_user ON sales(user_id);
CREATE INDEX idx_sale_details_sale ON sale_details(sale_id);
CREATE INDEX idx_sale_details_item ON sale_details(product_item_id);
CREATE INDEX idx_cash_movements_created_at ON cash_movements(created_at);
CREATE INDEX idx_cash_movements_pm ON cash_movements(payment_method_id);
CREATE INDEX idx_cash_movements_user ON cash_movements(user_id);
CREATE INDEX idx_return_details_sale_detail ON return_details(sale_detail_id);
CREATE INDEX idx_return_details_user ON return_details(user_id);
```

---

## 7. Integración Frontend ↔ Backend

Estado actual: el front está completo para **registrar, ver, editar y eliminar (desactivar)** calzado, pero **todavía no hay backend**. Todo lo que simula al servidor está aislado al final de `js/inventario/logica-registro-calzado.js`, bajo el bloque `MOCK DEL BACKEND — REEMPLAZAR CUANDO EXISTA LA API`. El resto del archivo (formulario, modos vista/edición, validaciones, construcción del payload) no debe cambiar al conectar la API, salvo que cambie el contrato.

### 7.1 Funciones mock a reemplazar

| Función mock | Endpoint a usar | Qué hace hoy | Qué debe hacer con el backend |
|---|---|---|---|
| `mockFetchProducts()` | `GET /api/products` | Lee `data/inventario.json` | Devolver los productos **activos** con variantes e ítems anidados (mismo formato del JSON) |
| `mockCreateProduct(payload)` | `POST /api/products` | Imprime el payload y agrega una fila a la tabla (`appendRowsToInventoryTable`) | Enviar el payload, esperar la respuesta y volver a consultar la lista |
| `mockUpdateProduct(payload)` | `PUT /api/products/{id}` | Imprime el payload, sella ids locales (`crypto.randomUUID()`) en lo nuevo y actualiza el producto en memoria (`syncSavedProduct`) | Enviar el payload, usar los ids devueltos y volver a consultar la lista |
| `mockDeleteProduct(product)` | `DELETE /api/products/{id}` | Marca `is_active = false` en memoria y quita la fila | Borrado **lógico** (`is_active = FALSE`, ver 2.4) y volver a consultar la lista |

Funciones auxiliares que también se eliminan o se simplifican al conectar el backend: `appendRowsToInventoryTable`, `syncSavedProduct` (ambas existen solo para reflejar cambios sin re-consultar) y `showBackendError` (ya está lista para mostrar los errores del servidor).

Además, la lista de categorías (`CATEGORIES` en el JS y las `<option>` del `<select>` en `html/inventario.html`) está fija; debe cargarse desde `GET /api/categories`.

### 7.2 Contrato del payload

**Crear (`POST /api/products`)**: sin ids.

```json
{
  "name": "Air Runner 2000",
  "category_id": 1,
  "variants": [
    {
      "color": "Negro / Rojo",
      "image_url": null,
      "items": [
        { "size": "40.5", "barcode": "7891234560010", "purchase_price": 45000, "sale_price": 75000, "stock": 5 }
      ]
    }
  ]
}
```

**Editar (`PUT /api/products/{id}`)**: lo existente lleva `id`; lo nuevo no.

```json
{
  "id": 1,
  "name": "Air Runner 2000",
  "category_id": 1,
  "variants": [
    {
      "id": 1,
      "color": "Negro / Rojo",
      "image_url": null,
      "items": [
        { "id": 1, "size": "40", "barcode": "7891234560001", "purchase_price": 45000, "sale_price": 75000, "stock": 11, "expected_stock": 8 },
        { "id": 3, "size": "41", "barcode": "7891234560002", "purchase_price": 45000, "sale_price": 75000 },
        { "size": "43", "barcode": "7891234560099", "purchase_price": 45000, "sale_price": 75000, "stock": 4 }
      ]
    }
  ]
}
```

Reglas para el backend:

- **Ids:** un `id` presente significa "actualizar esa fila"; sin `id` significa "insertar". El front nunca envía ids inventados para lo nuevo.
- **Nada existente se elimina desde el front:** en edición no se pueden quitar colores ni tallas ya registradas. Si ya no se usan, la forma de retirarlos es desactivar (ver 2.4).
- **Stock con control de concurrencia:**
  - Ítem existente **sin** `stock` → el front no lo cambió; el backend **no debe tocar** su stock (puede haber cambiado por ventas mientras se editaba).
  - Ítem existente **con** `stock` y `expected_stock` → el backend actualiza solo si el stock actual es igual a `expected_stock` (comparación y actualización en una sola sentencia, p. ej. `UPDATE ... WHERE id = ? AND stock = ?`). Si no coincide, responde **`409`** con código `STOCK_CHANGED` y no guarda nada (la operación es transaccional).
  - Ítem nuevo → `stock` obligatorio, entero ≥ 0.
- **Imagen:** `image_url` viaja `null` hasta que exista el endpoint de subida de fotos. Para colores existentes sin foto nueva, el front reenvía la URL que ya tenía.
- **Código de barras:** el front lo autogenera (EAN-13 simulado) y el usuario puede cambiarlo por el real; el backend debe validar que sea **único** (restricción `UNIQUE` de `product_items.barcode`) y responder `409` indicando cuál está repetido. En edición, el de un ítem existente es de solo lectura.
- **Transaccionalidad:** crear o editar un modelo toca `products`, `product_variants` y `product_items` en **una sola transacción**.
- **Precios:** el cambio de precio en un ítem existente es válido; las ventas pasadas no se alteran porque `sale_details` congela el precio (ver 2.3).

### 7.3 Errores que el front ya sabe mostrar

| Código | Causa | Mensaje en el front |
|---|---|---|
| `409 STOCK_CHANGED` | `expected_stock` no coincide con el stock actual | "El stock cambió mientras editabas. Cierra y vuelve a abrir el producto para ver los datos actuales." (`showBackendError`) |
| `409` | Código de barras o color repetido en el modelo | Mostrar en la lista de errores de la modal (`showErrors`) |
| `422` | Validación (precios ≤ 0, stock negativo, talla inválida) | Mostrar en la lista de errores de la modal (`showErrors`) |

`showBackendError` hoy solo contempla `STOCK_CHANGED`; los demás códigos deben agregarse cuando el backend defina sus respuestas.

### 7.4 Pasos sugeridos para conectar

1. Implementar los 4 endpoints de 7.1 (más `GET /api/categories`) con los permisos del rol `ADMIN` (ver 3.1).
2. Reemplazar cada función `mock*` por su llamada real. Ninguna otra función debe cambiar de firma.
3. En el éxito de crear, editar o eliminar: volver a ejecutar `GET /api/products` y re-renderizar la tabla; con eso se eliminan `appendRowsToInventoryTable` y `syncSavedProduct`.
4. Invocar `showBackendError(error)` desde el `catch` del guardado y de las demás operaciones.
5. Eliminar `data/inventario.json` cuando ya nada lo use.