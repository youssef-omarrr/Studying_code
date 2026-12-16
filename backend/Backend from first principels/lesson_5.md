# Lesson 5: HTTP Protocol

## HTTP in one line
A stateless client-server protocol. The client sends a request, the server answers with a response, and the server keeps no memory between requests. Messages are plain text (or binary in newer versions), usually carried over TCP.

## Statelessness in practice
Because nothing is remembered between requests, developers add the memory themselves with **cookies**, **sessions** and **tokens**.

- **Cookie:** a small value the server sets on the browser; the browser sends it back on every request.
- **Session:** user data stored on the server, referenced by a session ID in the cookie.
- **Token:** a signed string (e.g. a JWT) sent in a header; the server verifies the signature instead of looking anything up.

## TCP and UDP
HTTP sits at the application layer and does not need one specific transport; it just needs something that can move bytes. It uses TCP for reliability.

- **TCP:** reliable, ordered, connection-based. Lost packets are resent. This is why HTTP can assume the request arrives intact.
- **UDP:** connectionless, fast, no guarantees. Used where speed beats accuracy (DNS, video, games).
- **HTTP/1.1:** one request at a time per connection, connections kept alive.
- **HTTP/2:** many requests in parallel over one connection, compressed headers, binary framing.
- **HTTP/3:** runs over QUIC (on top of UDP) and adds reliability back in a faster way.

## OSI model: where backend work sits
1. Physical
2. Data Link
3. Network (IP addresses)
4. Transport (TCP, UDP)
5. Session
6. Presentation
7. Application (HTTP, DNS, SSH)

Backend engineers mostly live in **layer 7**, the application layer. Layer 4 matters when you reason about reliability and performance.

## Request and response structure
Both messages have the same shape: a start line, headers, a blank line, then an optional body.

```
GET /users/123?active=true HTTP/1.1
Host: api.example.com
Authorization: Bearer abc123
Accept: application/json
```
```
HTTP/1.1 200 OK
Content-Type: application/json

{"id": 123, "name": "Sara"}
```
- **Request line:** method, path and query, version. A request body is optional (mostly on POST, PUT, PATCH).
- **Status line:** version, status code, reason phrase. The response body is the data, or empty for 204.

## Request headers
They tell the server about the client's environment, preferences and capabilities.

- **User-Agent:** what browser, app or OS is calling.
- **Authorization:** who is calling, usually `Bearer <token>`.
- **Cookie:** stored cookies sent back to identify the session.
- **Accept:** what response formats the client can handle (`application/json`).

## Other header categories
- **General headers:** apply to everything. `Date`, `Cache-Control`, `Connection`.
- **Representation headers:** describe the body. `Content-Type`, `Content-Length`, `Content-Encoding`, `ETag`.
- **Security headers:** enforce browser safety. `HSTS` (force HTTPS), `CSP` (restrict what can load), `X-Frame-Options` (block framing), `Set-Cookie` (with HttpOnly and Secure flags).
- **Host / Content-Length:** common practical ones; Host says which domain was requested when one IP serves many sites.

## Methods define intent
The method is the verb saying what the interaction means.

- **GET:** read, no side effects.
- **POST:** create or act, has a body.
- **PUT:** replace a whole resource.
- **PATCH:** change part of a resource.
- **DELETE:** remove a resource.
- **HEAD:** response headers only, no body.

**Safe** means it does not change state (GET). **Idempotent** means replaying it gives the same result: GET, PUT and DELETE are idempotent. **Non-idempotent** is POST (the note listed PUT by mistake): sending it twice creates two things.

## Status codes
- **2xx success:** 200 OK, 201 Created, 204 No Content.
- **3xx redirect:** 301 Moved Permanently, 304 Not Modified.
- **4xx client error:** 400 Bad Request, 401 Unauthenticated, 403 Forbidden, 404 Not Found, 409 Conflict, 422 Validation Failed, 429 Too Many Requests.
- **5xx server error:** 500 Internal Error, 502 Bad Gateway, 503 Unavailable, 504 Gateway Timeout.

Rule of thumb: **4xx means the caller did something wrong, 5xx means you did.** Never return 200 with `{"error": ...}` inside.

## OPTIONS and CORS
Browsers let a page call its own origin by default. **CORS** is the server saying which other origins are allowed, using headers like `Access-Control-Allow-Origin`.

- **Same origin:** same scheme, host and port.
- **Simple request:** a plain GET or POST with basic headers. The browser sends it directly and checks the response headers.
- **Preflighted request:** for anything tricky (custom headers, PUT, DELETE, JSON `Content-Type`), the browser first sends an **OPTIONS** request asking whether that method and those headers are supported. Only if the server says yes does it send the real request.

## Extensibility and control
HTTP is built to grow: new headers and methods can be added without breaking old clients, and the server can control client behaviour through headers (caching, redirects, security rules, auth challenges).

## One request end to end
```mermaid
%%{init: {"themeVariables": {"fontSize": "18px"}, "sequence": {"actorMargin": 60, "messageMargin": 40}}}%%
sequenceDiagram
  participant C as Client
  participant S as Server
  participant D as Database
  C->>S: GET /users/123<br/>Host, Authorization
  S->>D: SELECT * FROM users WHERE id = 123
  D-->>S: one row
  S-->>C: 200 OK<br/>Content-Type: application/json<br/>{"id":123,"name":"Sara"}
```
The whole protocol is that loop: request in, work done, status plus body out.

## HTTPS
HTTP over TLS: identical messages sent through an encrypted tunnel, on port 443 instead of 80. Nothing in the protocol above changes, only the channel.

## Burp Suite
A tool that sits between the browser and the server as a proxy, letting you intercept, inspect and edit requests and responses by hand. Used to test security: tampering with tokens, parameters and headers, and replaying requests.
