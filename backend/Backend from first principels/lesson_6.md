# **Lesson 6: Routing**

## **1. What is Routing?**

**Routing** determines which server handler should process an incoming request.

- **HTTP Method:** Expresses *what* the client wants to do (GET, POST, DELETE).
- **Route / Path:** Expresses *where* the client wants to perform the operation.

A route acts like a key that maps a request to a specific handler.

Example:

```js
app.get("/users", getUsers);
app.post("/users", createUser);
app.get("/products", getProducts);
```

The method + path determine which handler runs.

## **2. Route Matching**

The server matches incoming requests against registered routes.

```js
app.get("/users", handler);
```

This matches:

```http
GET /users
```

But not:

```http
POST /users 
GET /products
```

**Important:** The HTTP method and path together identify the route, not the path alone.

## **3. Dynamic Routes (Path Parameters)**

Used when part of the URL changes dynamically.

```js
app.get("/users/:id", handler);
```

- `:id` is a **Path Parameter**.
- It represents a variable part of the URL.
- Used to identify a specific resource.

Example:

```http
GET /users/123
```

The handler receives:

```js
req.params.id // "123"
```

**Real-world example:** `/products/50` retrieves product 50.

Path parameters usually express the identity of a resource, giving URLs semantic meaning.

## **4. Query Parameters**

Used to provide optional information, filtering, sorting, searching, or pagination.

Example:

```http
GET /products?category=phones&sort=price&page=2
```

Access them using:

```js
req.query.category // "phones"
req.query.sort     // "price"
req.query.page     // "2"
```

**Difference:**

- **Path Parameters:** Identify *which* resource (`/users/123`).
- **Query Parameters:** Specify how to *retrieve* or *filter* resources (`/users?role=admin`).

Query parameters are not limited to GET requests. They can also be used with POST, PUT, and other methods.

**Important correction:** GET requests can have bodies in some technical contexts, but GET bodies have no generally defined semantics and are not reliably supported. Query parameters are the conventional way to send GET filters and options.

## **5. Nested Routes**

Routes can be nested to represent relationships between resources.

Example:

```http
GET /users/123/orders
GET /users/123/orders/50
```

Meaning:

- `/users/123/orders`: Get orders belonging to user 123.
- `/users/123/orders/50`: Get order 50 belonging to user 123.

**Real-world example:** An e-commerce application organizes orders under their respective users.

```mermaid
flowchart TD
    A["/users"] --> B["/users/:userId"]
    B --> C["/users/:userId/orders"]
    C --> D["/users/:userId/orders/:orderId"]
```

## **6. Route Versioning and Deprecation**

APIs evolve over time. Versioning allows developers to introduce changes without breaking existing clients.

Example:

```http
GET /api/v1/users
GET /api/v2/users
```

- **Versioning:** Maintains multiple API versions.
- **Deprecation:** Announces that an older version will eventually stop being supported.
- **Backward Compatibility:** New changes don't break existing clients.

**Real-world example:** A mobile application using API v1 can continue working while newer application versions migrate to API v2.

## **7. Catch-All Routes**

A **Catch-All Route** matches requests that haven't matched any previously registered route.

Example:

```js
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});
```

Useful for:

- Handling undefined routes.
- Returning consistent 404 responses.
- Providing fallback behavior.

**Important:** Register catch-all routes ***after*** your actual routes; otherwise, they may intercept requests before the correct handler.

## **8. Complete Routing Example**

```mermaid
flowchart TD
    A[Incoming HTTP Request] --> B{Match Method + Path}
    B -->|GET /users| C[Get All Users]
    B -->|GET /users/:id| D[Get Specific User]
    B -->|POST /users| E[Create User]
    B -->|No Match| F[404 Not Found]
```

### **Quick Takeaways**

| Concept          | Purpose                                    |
| ---------------- | ------------------------------------------ |
| Method + Route   | Determines which handler executes.         |
| Path Parameters  | Identify a specific resource.              |
| Query Parameters | Filtering, sorting, searching, pagination. |
| Nested Routes    | Represent relationships between resources. |
| Versioning       | Support API evolution.                     |
| Deprecation      | Phase out old API versions.                |
| Catch-All        | Handle unmatched requests.                 |

**Remember:** Routing answers *where the request goes*, while the HTTP method answers *what the client wants to do*.
