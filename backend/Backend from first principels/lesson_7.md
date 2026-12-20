# **Lesson 7: Serialization and Deserialization**

## **1. What is Serialization?**

When two applications communicate, they need a **shared data format** so they can understand each other's data, regardless of the programming language they use.

- **Serialization:** Converting an application's data into a standard format that can be transmitted or stored.
- **Deserialization:** Converting that standard format back into the application's native data structures.

**Example:** A JavaScript frontend communicates with a Rust backend. JavaScript objects are serialized into JSON, sent over HTTP, then deserialized into Rust structs.

``` mermaid
flowchart LR
    A["JavaScript Object"] -->|Serialization| B["JSON"]
    B -->|Network| C["JSON"]
    C -->|Deserialization| D["Rust Struct"]
```

The same process happens in reverse when the server sends a response.

## **2. Serialization Formats**

Serialization formats are generally divided into two categories:

### **Text-Based Formats**

Human-readable formats that represent data as text.

| Format                            | Description                                                   |
| --------------------------------- | ------------------------------------------------------------- |
| JSON (JavaScript Object Notation) | Lightweight, widely used in APIs.                             |
| XML (Extensible Markup Language)  | Uses nested tags to represent data.                           |
| YAML (YAML Ain't Markup Language) | Human-friendly format, commonly used for configuration files. |

Example JSON:

```json
{
  "id": 123,
  "name": "Sara",
  "active": true
}
```

### **Binary Formats**

Represent data as bytes rather than human-readable text.

| Format                      | Description                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------- |
| Protocol Buffers (Protobuf) | Developed by Google; compact and efficient, uses schemas.                             |
| Apache Avro                 | Binary serialization format, commonly used in distributed data systems; uses schemas. |

**Advantages of binary formats:**

- Smaller message sizes.
- Faster serialization/deserialization in many workloads.
- Useful for high-performance communication.

**Trade-off:** Usually harder to inspect manually than JSON.

## **3. Real-World Example**

Imagine a frontend sending user information to a backend:

``` mermaid
sequenceDiagram
    participant F as JavaScript Frontend
    participant N as Network
    participant B as Rust Backend

    F->>F: JavaScript Object
    F->>F: Serialize to JSON
    F->>N: Send JSON
    N->>B: Deliver JSON
    B->>B: Deserialize into Rust Struct
    B->>B: Process User Data
    B-->>F: JSON Response
```

**Key takeaway:** Serialization provides a common language for applications written in different programming languages to exchange data.

- Serialization = Application data → Transfer format.
- Deserialization = Transfer format → Application data.

**Remember:** JSON is a serialization format, not a programming language. Despite its name, it is language-independent.