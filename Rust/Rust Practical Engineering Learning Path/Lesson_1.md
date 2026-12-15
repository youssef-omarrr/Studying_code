# **Lesson 1: Rust's mental model and your first tool**



Lesson 1

Beginner-friendly, engineering-focused



## **1. First, why does Rust exist?**

Imagine you're building a document-processing service.

You want:

- High performance.
- Low memory consumption.
- Safe memory management.
- Reliable concurrency.
- No garbage collector running in the background.

Rust was designed to give you these properties.

Its central philosophy is:

**Catch as many programming errors as possible at compile time instead of discovering them at runtime.**

Compare:

| Language | Memory management                                 |
| -------- | ------------------------------------------------- |
| Python   | Automatic garbage collection / reference counting |
| Java     | Garbage collection                                |
| C        | Manual memory management                          |
| C++      | Manual and automatic resource management          |
| Rust     | Ownership system enforced by compiler             |

Rust doesn't have a traditional garbage collector. Instead, it uses ownership rules to determine when resources can be released.

We'll explore this in Lesson 2.

## **2. Understand the Rust development workflow**

Rust has three important tools:

| Tool     | Purpose                                          |
| -------- | ------------------------------------------------ |
| `rustc`  | Compiles Rust code                               |
| `cargo`  | Manages projects, dependencies, builds and tests |
| `rustup` | Installs and manages Rust toolchains             |

Think of Cargo as a combination of a project manager, build system, and package manager.

You will use Cargo most of the time.

### **Create your first project**

In PowerShell:

```
cargo new text-stats
cd text-stats
```

You'll get this structure:

```
text-stats/
├── Cargo.toml
└── src/
    └── main.rs
```

- `Cargo.toml`: Project configuration and dependencies.
- `src/main.rs`: Application entry point.

Run it:

```
cargo run
```

Other commands worth knowing:

| Command                 | Purpose                                         |
| ----------------------- | ----------------------------------------------- |
| `cargo check`           | Check code without producing an executable      |
| `cargo build`           | Compile the project                             |
| `cargo run`             | Compile and execute                             |
| `cargo build --release` | Optimized production build                      |
| `cargo test`            | Run tests                                       |
| `cargo fmt`             | Format code                                     |
| `cargo clippy`          | Detect common mistakes and suggest improvements |

**Engineering tip:** Use `cargo check` frequently while developing. It's faster than a full build in many situations.

## **3. Your first practical application: Text Statistics**

We're going to build a small command-line tool that reads a text file and calculates:

- Number of lines.
- Number of words.
- Number of bytes.

This is a small but realistic example of file processing.

Replace `src/main.rs` with:

```rs
use std::{env, fs, error::Error};

fn main() -> Result<(), Box<dyn Error>> {
    let path = env::args()
        .nth(1)
        .ok_or("Usage: cargo run -- <file>")?;

    let contents = fs::read_to_string(&path)?;

    let lines = contents.lines().count();
    let words = contents.split_whitespace().count();
    let bytes = contents.len();

    println!("File: {path}");
    println!("Lines: {lines}");
    println!("Words: {words}");
    println!("Bytes: {bytes}");

    Ok(())
}

```

Create a `sample.txt` file in the project root:

```
Rust is a systems programming language.
It focuses on performance and safety.
```

Run:

```
cargo run -- sample.txt
```

### **4. Understand the important APIs**

Don't worry about every syntax detail yet. Understand these functions:

| API                    | What it does                     | Why it matters       |
| ---------------------- | -------------------------------- | -------------------- |
| `env::args()`          | Retrieves command-line arguments | Building CLI tools   |
| `.nth(1)`              | Retrieves the second argument    | Accessing user input |
| `fs::read_to_string()` | Reads a file into a String       | File processing      |
| `.lines()`             | Iterates over lines              | Text processing      |
| `.split_whitespace()`  | Splits text into words           | Parsing              |
| `.count()`             | Counts iterator elements         | Data analysis        |

One detail: `String::len()` returns the number of bytes, not necessarily the number of visible characters. This matters with UTF-8 text.

### **5. Three Rust concepts hiding in this example**

These are important, even though we'll study them properly later.

**A.&#x20;**`let`

```rs
let words = contents.split_whitespace().count();
```

Creates a variable. By default, Rust variables are immutable.

You cannot reassign `words` unless you declare it with `mut`.

**B.&#x20;**`?`

```rs
let contents = fs::read_to_string(&path)?;
```

This is one of the most important operators in Rust.

It means:

- If the operation succeeds, extract the successful value.
- If it fails, return the error to the caller.

No need to manually check every error.

**C.&#x20;**`Result`

```rs
fn main() -> Result<(), Box<dyn Error>>
```

This tells Rust that the application can finish successfully or return an error.

Unlike many languages, Rust encourages explicit error handling instead of relying on exceptions.

We'll dedicate an entire lesson to this.

## **6. Engineering decisions: when is Rust appropriate here?**

Imagine you need to process 100,000 documents.

- Python is excellent for quickly prototyping the processing pipeline.
- Rust is worth considering when processing speed, memory efficiency, or concurrency becomes important.
- You could also build the processing engine in Rust and expose it to Python.

The important thing is that Rust isn't automatically better. It gives you different engineering trade-offs.

# **7. Your first challenge**

Practical exercise

Modify the application to calculate two additional statistics:

1. The average word length.
2. The longest word in the file.

Expected output (for the supplied sample):

```
File: sample.txt
Lines: 2
Words: 12
Bytes: 77
Average word length: 5.5
Longest word: programming
```

Don't worry if you don't know the Rust APIs needed yet. That's part of the exercise.

**Requirements:**

- Don't use external libraries.
- Don't hardcode the results.
- Handle an empty file without dividing by zero.
- Keep the implementation simple.

## **8. What comes next?**

Our next lesson is probably the most important lesson in the entire Rust learning path:

**Ownership, borrowing, and references.**

We'll cover:

- Why Rust doesn't let you freely share and modify data.
- `String` vs `&str`.
- `&T` vs `&mut T`.
- `.clone()` and why excessive cloning is usually undesirable.
- How to recognize and fix borrow-checker errors.
- When ownership transfer is actually useful.
