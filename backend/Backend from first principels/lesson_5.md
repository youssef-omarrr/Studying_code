# Lesson 5: HTTP Protocol

## 1. What is HTTP?

**HTTP (Hypertext Transfer Protocol)** is a stateless client-server protocol used to exchange data.

- Client sends a **Request**.
- Server processes it and returns a **Response**.
- Stateless means the server doesn't automatically remember previous requests.

### Maintaining State

Since HTTP is stateless, applications use:

- **Cookies:** Small data stored in the browser and sent with matching requests.
- **Sessions:** User information stored on the server, identified by a Session ID (usually stored in a cookie).
- **Tokens:** Signed credentials (e.g., JWT: JSON Web Token) sent in the `Authorization` header and verified by the server.

**Example:** After login, the server creates a session and sends a cookie containing its ID. The browser sends it with future requests to identify the user.

---

## 2. TCP, UDP and HTTP Versions

HTTP needs a transport protocol to transfer data.

| Protocol | Characteristics | Common Uses |
|---|---|---|
| TCP (Transmission Control Protocol) | Reliable, ordered, connection-oriented; retransmits lost data. | HTTP/1.1, HTTP/2 |
| UDP (User Datagram Protocol) | Connectionless, low overhead, no delivery/order guarantees. | DNS, gaming, real-time media |

### HTTP Versions

| Version | Transport | Main Features |
|---|---|---|
| HTTP/1.1 | TCP | Persistent connections; generally one active response at a time per connection. |
| HTTP/2 | TCP | Multiplexing (multiple streams over one connection), binary framing, header compression. |
| HTTP/3 | QUIC over UDP | Reliable transport, encryption, multiplexing, reduced head-of-line blocking. |

- **Keep-Alive:** Reuses an existing connection instead of creating a new one.
- **Multiplexing:** Allows multiple requests/responses to share one connection.
- **QUIC:** A reliable, encrypted transport protocol built on UDP.

**Example:** TCP is useful for downloading files accurately; UDP is useful for live gaming where receiving the latest update quickly matters.

---

## 3. OSI Model

The **OSI (Open Systems Interconnection) Model** divides networking into seven layers.

| Layer | Name | Examples / Responsibility |
|---|---|---|
| 7 | Application | HTTP, DNS, SSH |
| 6 | Presentation | Data encoding, encryption |
| 5 | Session | Managing communication sessions |
| 4 | Transport | TCP, UDP |
| 3 | Network | IP addressing and routing |
| 2 | Data Link | Ethernet, Wi-Fi |
| 1 | Physical | Cables, radio signals |

Backend developers mainly work at Layer 7, but Layers 3-4 matter for networking and performance.

---

## 4. HTTP Request and Response

Both follow this structure:

1. Start line.
2. Headers.
3. Empty line.
4. Optional body.

**Request:**
```http
GET /users/123?active=true HTTP/1.1
Host: api.example.com
Authorization: Bearer abc123
Accept: application/json
```

- **Method:** GET (the operation).
- **Path:** `/users/123` (the resource).
- **Query Parameter:** `active=true` (additional filtering).
- **Version:** HTTP/1.1.
- **Headers:** Additional request information.
- **Body:** Data sent to the server, commonly with POST, PUT, PATCH.

**Response:**
```http
HTTP/1.1 200 OK
Content-Type: application/json

{"id":123,"name":"Sara"}
```

- **Status Line:** Version + status code + reason phrase.
- **Headers:** Response metadata.
- **Body:** Returned data (empty for 204 No Content).

---

## 5. HTTP Headers

Headers are key-value pairs that provide additional information about requests and responses.

| Header | Purpose |
|---|---|
| `Host` | Requested domain; important when multiple domains share an IP. |
| `User-Agent` | Identifies client software/browser. |
| `Authorization` | Authentication credentials. |
| `Cookie` | Sends stored cookies. |
| `Accept` | Preferred response format. |
| `Content-Type` | Body format (e.g., JSON). |
| `Content-Length` | Body size in bytes. |
| `Content-Encoding` | Compression format. |
| `Cache-Control` | Caching rules. |
| `ETag` | Identifies a resource version. |
| `Set-Cookie` | Instructs the browser to store a cookie. |
| `Origin` | Origin that initiated the request. |

**Security-related headers/attributes:**
- **HSTS (HTTP Strict Transport Security):** Forces HTTPS.
- **CSP (Content Security Policy):** Restricts resources a browser can load.
- **X-Frame-Options:** Controls embedding inside frames.
- **HttpOnly:** Prevents JavaScript from reading a cookie.
- **Secure:** Sends cookies only over secure connections.
- **SameSite:** Controls cookie sending in cross-site requests.

---

## 6. HTTP Methods

| Method | Purpose | Safe? | Idempotent? |
|---|---|---|---|
| GET | Retrieve data | Yes | Yes |
| POST | Create / perform an action | No | No (usually) |
| PUT | Replace a resource | No | Yes |
| PATCH | Partially update a resource | No | Not necessarily |
| DELETE | Delete a resource | No | Yes |
| HEAD | Retrieve headers only | Yes | Yes |
| OPTIONS | Discover supported communication options | Yes | Yes |

- **Safe:** Not intended to modify server state.
- **Idempotent:** Repeating the same request has the same intended effect as sending it once.

**Example:** Deleting a user twice has the same intended final result: the user doesn't exist. Creating an order twice may create two orders.

---

## 7. HTTP Status Codes

| Category | Meaning | Examples |
|---|---|---|
| 1xx | Informational | 100 Continue, 101 Switching Protocols |
| 2xx | Success | 200 OK, 201 Created, 204 No Content |
| 3xx | Redirection / caching | 301 Moved Permanently, 302 Found, 304 Not Modified |
| 4xx | Client error | 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict, 422 Validation Error, 429 Too Many Requests |
| 5xx | Server error | 500 Internal Server Error, 502 Bad Gateway, 503 Unavailable, 504 Gateway Timeout |

**Important distinctions:**
- `401`: Missing or invalid authentication.
- `403`: Not allowed to perform the action.
- `409`: Conflict with current resource state.
- `422`: Request understood, but its data is invalid.
- `502`: Invalid response from an upstream server.
- `504`: Upstream server took too long.

**Rule:** 4xx generally indicates a request/client issue; 5xx indicates a server or upstream failure. Don't return `200 OK` for failed operations.

---

## 8. Request Lifecycle

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Backend
    participant D as Database

    C->>S: GET /users/123
    S->>D: Find user 123
    D-->>S: User record
    S-->>C: 200 OK + JSON
```

The server receives a request, executes application logic, optionally queries a database, and returns an HTTP response.

---

## 9. Same-Origin Policy, CORS and OPTIONS

### Same-Origin Policy (SOP)

A browser security policy that restricts JavaScript from accessing resources belonging to a different origin.

An **Origin** consists of:

- Protocol (scheme): `https`
- Domain (host): `example.com`
- Port: `443`

Changing any of these creates a different origin.

### CORS (Cross-Origin Resource Sharing)

Allows servers to specify which external origins can access their resources through browser JavaScript.

Example:

Frontend: `https://myapp.com`  
Backend: `https://api.myapp.com`

The backend can allow the frontend using:

```http
Access-Control-Allow-Origin: https://myapp.com
```

**Important:** CORS is enforced by browsers, not an authentication mechanism. It doesn't prevent Postman, curl, or other servers from making requests.

### Simple vs. Preflight Requests

- **Simple Request:** Meets browser-defined conditions (typically GET, HEAD, or POST with permitted headers/content types). Browser sends it directly.
- **Preflight Request:** For requests outside those conditions, the browser first sends an OPTIONS request to check permissions.

Example:

```http
OPTIONS /users/123
Origin: https://myapp.com
Access-Control-Request-Method: DELETE
Access-Control-Request-Headers: authorization
```

Server responds:

```http
Access-Control-Allow-Origin: https://myapp.com
Access-Control-Allow-Methods: GET, POST, DELETE
Access-Control-Allow-Headers: Authorization
```

If permitted, the browser sends the actual DELETE request.

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server

    B->>S: OPTIONS (Preflight)
    S-->>B: Allowed methods, headers and origin
    B->>S: Actual Request
    S-->>B: Actual Response
```

**OPTIONS:** Asks which communication options are supported by a resource. Commonly used for CORS preflight, but not limited to it.

---

## 10. HTTP Extensibility

HTTP is extensible because its behavior can be controlled or extended through:

- **Headers:** Add metadata and preferences.
- **Custom Headers:** Carry application-specific information.
- **Methods:** Define operations.
- **Status Codes:** Communicate outcomes.

**Example:** A client sends `Accept-Language: en` and `Accept-Encoding: gzip` to request English content with compression.

---

## 11. HTTP Caching

Caching stores responses for reuse, reducing network traffic, server load, and response time.

### Cache-Control

Defines how and for how long a response can be cached.

```http
Cache-Control: public, max-age=3600
```

- `public`: Shared caches can store the response.
- `max-age`: Freshness lifetime in seconds.
- `private`: Only private caches (e.g., browser) can store it.
- `no-cache`: Must revalidate before reuse.
- `no-store`: Must not store the response.

### ETag and Conditional Requests

**ETag (Entity Tag):** An identifier for a specific resource version.

1. Server returns `ETag: "abc123"`.
2. Client caches the response.
3. Later, client sends `If-None-Match: "abc123"`.
4. If unchanged, server returns `304 Not Modified` (no body).
5. If changed, server returns `200 OK` with updated data.

**Last-Modified / If-Modified-Since:** Similar mechanism, but uses modification dates instead of ETags.

### HTTP Cache vs. Client-Side Cache

- **HTTP Caching:** Uses HTTP headers; handled by browsers, proxies, and CDNs (Content Delivery Networks).
- **Client-Side Data Caching:** Managed by frontend libraries, which control cached server data, refetching, and invalidation.

**Example: TanStack Query (formerly React Query):** Caches API results, displays previously fetched data immediately, refetches stale data, and invalidates outdated data.

It complements HTTP caching rather than replacing it.

---

## 12. Content Negotiation

The client communicates its preferences, and the server selects an appropriate response representation.

| Header | Purpose |
|---|---|
| `Accept` | Preferred data format (JSON, HTML, etc.). |
| `Accept-Language` | Preferred language. |
| `Accept-Encoding` | Supported compression formats. |

**Example:** A browser sends `Accept-Language: ar`; the server returns Arabic content.

---

## 13. HTTP Compression

Reduces transferred data size, improving performance and saving bandwidth.

Client sends:

```http
Accept-Encoding: gzip, br
```

Server responds:

```http
Content-Encoding: gzip
```

Common formats:
- **Gzip:** Widely supported.
- **Brotli (br):** Often better compression for web content.
- **Zstandard (zstd):** Modern compression format.

The browser automatically decompresses the response.

**Example:** An API returns a 5 MB JSON response. Compression can significantly reduce its network transfer size, at the cost of some CPU processing.

---

## 14. Persistent Connections (Keep-Alive)

HTTP/1.1 supports persistent connections by default, allowing multiple requests to reuse one TCP connection.

Without reuse: Establish connection → Request → Response → Close → Repeat.

With reuse: Establish connection → Multiple requests/responses → Close when needed.

- HTTP/1.1: Persistent connections, generally no multiplexing.
- HTTP/2: Multiple streams over one connection.
- HTTP/3: Multiple streams over QUIC.

`Connection: keep-alive` is generally unnecessary in HTTP/1.1 because persistence is already the default.

---

## 15. Large Requests and Responses

### Multipart/Form-Data

Used to send multiple logically separate parts in one request, especially file uploads.

A **Boundary** is a delimiter separating the parts.

```http
Content-Type: multipart/form-data; boundary=MyBoundary
```

**Example:** Uploading a profile picture together with username and email in one request.

### Chunked Transfer Encoding

HTTP/1.1 mechanism for sending a response in chunks without knowing its total size beforehand.

```http
Transfer-Encoding: chunked

5
Hello
6
 World
0
```

Each chunk starts with its size in hexadecimal; `0` marks the end.

**Example:** Streaming a dynamically generated report without waiting for the entire report to be generated.

**Difference:**
- Multipart: Separates logical parts (fields/files).
- Chunked: Transfers a body in pieces without a predetermined content length.

HTTP/2 and HTTP/3 use their own framing mechanisms instead of HTTP/1.1 chunked transfer encoding.

---

## 16. HTTPS, SSL and TLS

- **HTTP:** Transfers data without transport encryption.
- **HTTPS (Hypertext Transfer Protocol Secure):** HTTP protected by TLS.
- **SSL (Secure Sockets Layer):** Old, deprecated security protocol.
- **TLS (Transport Layer Security):** Modern protocol that replaced SSL.

### How HTTPS Works

Before exchanging HTTP data, the client and server establish a secure TLS connection.

1. Client initiates a TLS handshake.
2. Server sends its digital certificate.
3. Client verifies the certificate.
4. Both establish shared encryption keys.
5. Encrypted HTTP communication begins.

```mermaid
sequenceDiagram
    participant C as Browser
    participant S as Server

    C->>S: ClientHello
    S-->>C: ServerHello + Certificate
    C->>C: Verify Certificate
    Note over C,S: Establish encryption keys
    C->>S: Finished
    S-->>C: Finished
    Note over C,S: Secure connection established
    C->>S: Encrypted HTTP Request
    S-->>C: Encrypted HTTP Response
```

### What TLS Provides

- **Confidentiality:** Prevents outsiders from reading data.
- **Integrity:** Detects data modification.
- **Authentication:** Verifies server identity through its certificate.

**Example:** When logging into your bank, HTTPS protects your credentials while they travel between your browser and the bank's server.

**Important:** HTTPS protects data in transit; it doesn't prevent application vulnerabilities such as SQL injection or weak authentication.