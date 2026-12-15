# **Rust Learning: Lesson 1 (Updated)**



Revised lesson

Engineering fundamentals



First, one important thing about how we'll approach Rust from now on: **we won't just learn what to write. We'll understand what the code means, why Rust works that way, and what happens behind the scenes.**

I'll assume you understand general programming concepts, but I'll explain Rust-specific syntax, operators, types, and terminology whenever they appear in code.

Let's organize your questions in the order that makes the most sense.

# **Part 1: Why is Rust so fast and memory-efficient?**

You've probably noticed that several applications and tools have been rewritten in Rust recently, or have Rust-based alternatives.

Examples include:

- Firefox: Uses Rust in parts of its browser engine.
- Discord: Has used Rust for performance-critical services.
- ripgrep: A fast search tool written in Rust.
- Bun: Uses Zig rather than Rust, an interesting example of the same systems-programming motivations.

Why can Rust applications be so fast?

There are four major reasons.

## **1. Rust compiles to native machine code**

Consider Python:

```
x = 10y = 20print(x + y)
```

Python normally executes your program through its runtime (CPython), which handles objects, dynamic types, and other runtime operations.

Rust:

```
fn main() {
    let x = 10;
    let y = 20;
    println!("{}", x + y);
}
```

Rust compiles your program into machine code that your processor can execute directly.

The compiler can perform optimizations before the application runs.

For example:

- Remove unnecessary calculations.
- Inline small functions.
- Optimize loops.
- Eliminate unused code.
- Optimize memory access.

This is called **ahead-of-time compilation (AOT)**.

C and C++ work similarly.

An important distinction: C# also compiles to an intermediate representation (IL), and the .NET runtime uses a JIT compiler to generate native machine code. So Rust doesn't automatically beat every C# application.

## **2. No traditional garbage collector**

This is one of the biggest differences.

Languages such as Java and C# generally use garbage collection (GC).

Imagine you create 1 million objects:

```
var users = new List<User>();

for (int i = 0; i < 1_000_000; i++)
{
    users.Add(new User());
}
```

Eventually, many of these objects might become unused.

The garbage collector identifies objects that are no longer reachable and reclaims their memory.

This is convenient, but it has costs:

- Tracking object references.
- Garbage collection cycles.
- Additional memory overhead.
- Potential pauses or latency spikes.

Rust takes a different approach.

It uses a system called **ownership** to determine when memory should be released.

For example:

```
fn main() {
    let message = String::from("Hello Rust");
}
```

When `main()` finishes, `message` goes out of scope, and Rust automatically releases its allocated memory.

No garbage collector needs to discover that the object is unused.

This is called deterministic resource management.

**Important:** Rust does perform runtime work, and some operations allocate memory dynamically. It simply doesn't use a traditional tracing garbage collector.

## **3. Memory layout and control**

Rust gives developers more control over how data is stored.

For example:

```
let numbers: [i32; 3] = [10, 20, 30];
```

This creates a fixed-size array of three 32-bit integers.

Its elements are stored contiguously in memory.

**Conceptual memory layout**

# **10**

i32

# **20**

i32

# **30**

i32

Three adjacent integer values in memory.

Contiguous memory can improve CPU cache utilization and reduce the overhead of accessing data.

Rust also allows you to control whether you use:

- Stack-allocated values.
- Heap-allocated values.
- References to existing values.
- Dynamically allocated collections.

This is useful in performance-critical applications.

## **4. Zero-cost abstractions**

This is an important Rust philosophy.

Rust allows you to write high-level code without necessarily paying the runtime cost usually associated with high-level abstractions.

For example:

```
let numbers = vec![1, 2, 3, 4, 5];

let result: Vec<i32> = numbers
    .iter()
    .filter(|&&n| n > 2)
    .map(|&n| n * 2)
    .collect();
```

You are using iterators, filtering, and mapping instead of manually managing loop indices.

The compiler can optimize these operations, often eliminating abstraction overhead.

This is what Rust calls zero-cost abstractions.

It doesn't mean every Rust abstraction is free. It means the language aims to provide abstractions whose cost can be optimized away.

### **So why are applications being rewritten in Rust?**

Usually because developers want some combination of:

1. Better performance.
2. Lower memory consumption.
3. More predictable latency.
4. Better memory safety than C and C++.
5. Better control over system resources.

However, rewriting an application in Rust doesn't guarantee improvement. Architecture, algorithms, database queries, network latency, and implementation quality still matter.

# **Part 2: Mutable vs immutable variables**

This is simpler than it sounds.

A variable is **immutable** when you cannot change the value it holds after initialization.

A variable is **mutable** when you can change its value.

In Rust, variables are immutable by default.

### **Immutable example**

```
fn main() {
    let age = 25;

    age = 26; // Compiler error!
}
```

Why?

Because Rust doesn't allow reassignment of `age` unless you explicitly permit it.

### **Mutable example**

```
fn main() {
    let mut age = 25;

    age = 26;

    println!("{age}");
}
```

The important difference is `mut`.

| Syntax              | Meaning            |
| ------------------- | ------------------ |
| `let age = 25;`     | Immutable variable |
| `let mut age = 25;` | Mutable variable   |

## **Why does Rust default to immutable?**

Because changing data unexpectedly is a common source of bugs.

Imagine a function receives a variable and changes it somewhere deep inside the application.

If everything is mutable, tracking where that change happened becomes difficult.

Rust encourages you to make modifications explicit.

For example:

```
let mut counter = 0;

counter += 1;
counter += 1;
```

You can immediately see that `counter` is intended to change.

**Important distinction:** Immutable doesn't necessarily mean the underlying data can never change. It means you cannot mutate that data through that particular binding. Interior mutability mechanisms such as `Mutex` and `RefCell` provide controlled exceptions.

Also, `mut` on a variable and `&mut` on a reference are related but different concepts. We'll cover the latter in ownership and borrowing.

# **Part 3: Ownership and borrowing**

This is probably the most important Rust concept.

Your comparison with C pointers is actually a good starting point, but ownership and borrowing are not exactly the same thing.

Let's build the understanding step by step.

## **1. First, understand stack and heap**

When a program runs, it uses different memory regions.

Two important ones are:

- **Stack:** Stores function-local values and other data with predictable lifetimes and sizes.
- **Heap:** Stores dynamically allocated data whose size or lifetime isn't necessarily known at compile time.

For example:

```
let age = 25;
let name = String::from("Youssef");
```

Conceptually:

**Stack**

**age**

# **25**

Integer stored directly in the stack variable.

**name**

## **Pointer**

Heap allocation

The String value holds metadata including a pointer, length, and capacity.

**Heap**

## **Youssef**

Actual dynamically allocated string bytes.

This is a conceptual representation. Rust's actual memory layout can depend on the type and compiler.

## **2. What is ownership?**

Ownership is Rust's system for deciding who is responsible for a value.

Rust has three fundamental ownership rules:

1. Every value has an owner.
2. A value can have only one owner at a time.
3. When its owner goes out of scope, the value is dropped (its resources are released).

Consider:

```
fn main() {
    let name = String::from("Youssef");

    let another_name = name;

    println!("{another_name}");
}
```

What happened?

Initially:

```
let name = String::from("Youssef");
```

`name` owns the String.

Then:

```
let another_name = name;
```

Ownership transfers from `name` to `another_name`.

This is called a **move**.

The old variable can no longer be used:

```
println!("{name}"); // Compiler error!
```

Why?

Because Rust prevents two independent owners from trying to release the same heap allocation.

If both variables owned the same allocation, they could both attempt to free it, causing a double-free error.

Instead, Rust transfers ownership.

**Ownership transfer**

**name**

Owns String

Move ownership

**another_name**

Now owns String

### **What about integers?**

Try this:

```
let age = 25;
let another_age = age;

println!("{age}");
```

This works!

Why?

Because integers such as `i32` implement a trait called `Copy`.

Instead of transferring ownership, Rust copies their value.

This is an important distinction:

| Type                 | Typical assignment behavior               |
| -------------------- | ----------------------------------------- |
| `i32`, `bool`, `f64` | Copy                                      |
| `String`             | Move                                      |
| `Vec<T>`             | Move                                      |
| `&str`               | Copy                                      |
| `&T`                 | Copy, when the referenced type permits it |

A `String` can also be explicitly cloned:

```
let name = String::from("Youssef");

let another_name = name.clone();
```

Now both variables own independent String allocations containing the same text.

But cloning potentially involves memory allocation and copying data, so don't use `.clone()` everywhere just to silence compiler errors.

## **3. What is borrowing?**

Now we get to your C pointer comparison.

In C, you can pass a pointer to a function so that it can access or modify the original variable.

Rust has a similar concept called **borrowing**.

Borrowing allows you to use a value without taking ownership of it.

Look at this:

```
fn print_name(name: &String) {
    println!("{name}");
}

fn main() {
    let name = String::from("Youssef");

    print_name(&name);

    println!("{name}");
}
```

Let's understand the important parts.

### **What does&#x20;**`&String`**&#x20;mean?**

- `String` is the type.
- `&String` means a reference to a String.
- `&name` creates a reference to the existing variable.

The function receives access to the original String without becoming its owner.

After the function finishes, `name` is still valid.

No ownership transfer occurred.

**Borrowing**

**name owns String**

## **Youssef**

**print_name(&name)**

Temporarily borrows a reference.

Original owner remains name

### **What about changing the original value?**

In Rust, you need a mutable reference.

```
fn change_name(name: &mut String) {
    name.push_str(" Omar");
}

fn main() {
    let mut name = String::from("Youssef");

    change_name(&mut name);

    println!("{name}");
}
```

Output:

```
Youssef Omar
```

Understand these three things:

| Syntax        | Meaning                                     |
| ------------- | ------------------------------------------- |
| `&name`       | Immutable reference                         |
| `&mut name`   | Mutable reference                           |
| `&mut String` | Function accepts a mutable String reference |

Notice that we need both:

- `mut` when declaring the original variable.
- `&mut` when creating a mutable reference.

Rust also enforces strict borrowing rules:

1. You can have multiple immutable references at the same time.
2. You can have only one mutable reference at a time.
3. You cannot have mutable and immutable references to the same data simultaneously while those references are active.

Why?

To prevent situations where one part of your application reads data while another unexpectedly modifies it.

### **Comparing Rust and C**

| Operation                  | C                                | Rust                              |
| -------------------------- | -------------------------------- | --------------------------------- |
| Access original value      | Pointer                          | Reference                         |
| Modify original value      | Mutable pointer                  | Mutable reference                 |
| Copy data                  | Explicit or implicit copy        | `.clone()` or `Copy`              |
| Transfer responsibility    | Manual convention                | Ownership move                    |
| Prevent invalid references | Mostly programmer responsibility | Compiler-enforced borrowing rules |

**The important difference:** Rust references behave somewhat like C pointers, but they have additional safety guarantees enforced by the compiler.

Rust references are guaranteed to be valid while used and cannot be used to violate the borrowing rules.

### **So is ownership just copying vs modifying the original?**

Not quite.

There are three separate operations:

- **Copy:** Duplicate a value.
- **Move:** Transfer ownership of a value.
- **Borrow:** Temporarily access a value without taking ownership.

This distinction is fundamental to Rust.

# **Part 4: Is Rust faster than C#?**

Short answer: **Often, but not always.**

Rust and C# have different execution models.

## **How they execute**

**Rust**

Rust source code

Rust compiler (`rustc`)

Native machine code

CPU

**C#**

C# source code

C# compiler

.NET Intermediate Language (IL)

.NET runtime / JIT compiler

Native machine code

CPU

The distinction is that Rust normally compiles ahead of time, while C# normally uses JIT compilation through .NET.

C# also has Native AOT compilation, so it can produce native executables too.

## **Where Rust tends to win**

| Area                                      | Typical advantage |
| ----------------------------------------- | ----------------- |
| Memory consumption                        | Rust              |
| Low-level control                         | Rust              |
| Predictable latency                       | Rust              |
| CPU-intensive processing                  | Often Rust        |
| Memory-intensive workloads                | Often Rust        |
| Fast development                          | Often C#          |
| Enterprise application ecosystem          | C#                |
| Garbage-collected application development | C#                |

Why might Rust perform better?

1. No traditional garbage collector.
2. More control over memory allocation.
3. Less runtime overhead.
4. Static analysis and compiler optimizations.
5. Efficient abstractions and data structures.

But C# has an excellent optimizing JIT compiler, garbage collector, and highly optimized runtime.

For some workloads, C# can match or even outperform Rust.

For example, a heavily optimized C# application can be faster than poorly written Rust code.

**My recommendation:** Don't choose Rust just because it's faster. Choose it when its performance, memory safety, and resource-control characteristics justify the additional development complexity.

# **Part 5: Understanding Rust syntax**

Now let's break down the code you asked about.

```
let path = env::args()
    .nth(1)
    .ok_or("Usage: cargo run -- <file>")?;
```

This is a good example because it combines several important Rust concepts.

## **1.&#x20;**`let path`

```
let path = ...
```

Declares an immutable variable called `path`.

The type is inferred by the compiler from the expression on the right.

In this example, it will be a `String`.

## **2.&#x20;**`env::args()`

```
env::args()
```

This calls the `args` function inside the `env` module.

Let's break the `::` operator down.

In Rust, `::` is used to access something inside a module or type namespace.

For example:

```
std::fs::read_to_string()
```

Means:

- `std`: Standard library.
- `fs`: Filesystem module.
- `read_to_string`: Function inside that module.

Similarly:

```
env::args()
```

Here, `env` was imported from `std`:

```
use std::{env, fs};
```

`args()` retrieves the command-line arguments passed to your program.

For example:

```
cargo run -- sample.txt
```

The arguments include:

```
0: target executable path
1: sample.txt
```

The `--` tells Cargo that what follows should be passed to your application instead of being interpreted as Cargo options.

## **3. What do the dots mean?**

```
env::args()
    .nth(1)
    .ok_or(...)
```

The dot `.` is used to access a method or field on a value.

For example:

```
let name = String::from("Youssef");

name.len();
name.push_str(" Omar");
```

- `.len()` calls a method that returns the string's byte length.
- `.push_str()` calls a method that appends text.

When you put multiple method calls together, this is called **method chaining**.

For your example:

```
env::args()
    .nth(1)
    .ok_or(...)
```

It executes from top to bottom:

**Step 1:&#x20;**`env::args()`

Retrieve the command-line arguments.

**Step 2:&#x20;**`.nth(1)`

Get the argument at index 1, which should be the filename.

**Step 3:&#x20;**`.ok_or(...)`

If the argument exists, return it. Otherwise, create an error.

**Step 4:&#x20;**`?`

Extract the successful value or return the error from the function.

## **4. What is&#x20;**`<file>`**&#x20;and what do angle brackets mean?**

You asked about:

```
"Usage: cargo run -- <file>"
```

Here, `<file>` is just text in an error message. It means the user should provide a filename.

But angle brackets have another very important meaning in Rust: **generics and type parameters**.

For example:

```
Vec<i32>
```

Means a vector containing `i32` integers.

```
Option<String>
```

Means an optional String.

```
Result<String, String>
```

Means a result that either contains a String or an error represented by another String.

Think of the angle brackets as specifying what type a generic structure works with.

For example:

```
Vec<i32>
```

- `Vec` is the generic collection type.
- `i32` specifies the type of elements it contains.

This is similar to generics in C#:

```
List<int>
```

The concept is almost identical.

## **5. What is&#x20;**`Box<dyn Error>`**?**

Remember this function from Lesson 1?

```
fn main() -> Result<(), Box<dyn Error>>
```

Let's break it down.

First:

```
Result<T, E>
```

`Result` is a generic enum used for operations that can succeed or fail.

It has two possible variants:

```
Ok(value)
Err(error)
```

For example:

```
fn divide(a: f64, b: f64) -> Result<f64, String> {
    if b == 0.0 {
        return Err("Cannot divide by zero".to_string());
    }

    Ok(a / b)
}
```

The function can return:

- `Ok(5.0)` if the division succeeds.
- `Err("Cannot divide by zero")` if it fails.

Now let's understand the types.

```
Result<(), Box<dyn Error>>
```

| Part             | Meaning                                                      |
| ---------------- | ------------------------------------------------------------ |
| `Result`         | Represents success or failure                                |
| `()`             | Success contains no meaningful value                         |
| `Box`            | Heap-allocated owning pointer                                |
| `dyn Error`      | A value implementing the Error trait, using dynamic dispatch |
| `Box<dyn Error>` | An owning pointer to an error whose concrete type can vary   |

### **What is&#x20;**`dyn`**?**

Rust uses traits to define shared behavior.

For example, different error types can implement the standard `Error` trait.

`dyn Error` allows you to work with different concrete error types through the same interface.

This is called dynamic dispatch.

### **What is&#x20;**`Box`**?**

Normally, Rust wants to know the size of a type at compile time.

But different error types can have different sizes.

`Box<dyn Error>` stores the error on the heap and gives you an owning pointer to it.

This lets one function return different kinds of errors through a common interface.

For example, your program might encounter:

- A file-not-found error.
- A permission error.
- A parsing error.

All can be represented through `Box<dyn Error>`.

**Engineering note:** `Box<dyn Error>` is convenient for small applications and examples. In larger applications, you may want custom error types or libraries such as `thiserror` and `anyhow`.

# **Part 6: What is&#x20;**`Ok(())`**?**

This is another important Rust concept.

You saw:

```
fn main() -> Result<(), Box<dyn Error>> {
    println!("Hello Rust");

    Ok(())
}
```

Let's understand `()` first.

## **1. What is&#x20;**`()`**?**

In Rust, `()` is called the **unit type**.

It represents the absence of a meaningful value.

It's similar to `void` in C# or C.

For example, in C#:

```
void SayHello()
{
    Console.WriteLine("Hello");
}
```

In Rust:

```
fn say_hello() {
    println!("Hello");
}
```

A Rust function without an explicitly declared return type returns `()` by default.

Unlike C#'s `void`, Rust's unit type is an actual type and has a value, also written as `()`.

## **2. What does&#x20;**`Ok(())`**&#x20;mean?**

Remember:

```
Result<T, E>
```

The first generic parameter `T` is the success type.

The second parameter `E` is the error type.

Our function returns:

```
Result<(), Box<dyn Error>>
```

That means:

- If successful, return `()` (nothing meaningful).
- If unsuccessful, return an error.

Therefore:

```
Ok(())
```

Means:

**The operation succeeded, and there is no meaningful value to return.**

Compare:

```
Result<String, String>
```

A function returning this could return:

```
Ok("Success".to_string())
```

Or:

```
Err("Something went wrong".to_string())
```

But our `main()` doesn't need to return any meaningful data. It just needs to indicate success or failure.

That's why it returns `Ok(())`.

# **Part 7: Correcting an important misconception about Rust errors**

You mentioned:

> Any function always returns a tuple of (if succeeded and error msg if failed).

This is not quite correct.

Rust does NOT force every function to return a success/error tuple.

Instead, Rust provides a type called `Result`, which functions can choose to return when an operation might fail.

For example:

```
fn add(a: i32, b: i32) -> i32 {
    a + b
}
```

This function returns an `i32`, not a tuple or `Result`.

But:

```
fn read_file() -> Result<String, std::io::Error> {
    std::fs::read_to_string("sample.txt")
}
```

This function returns a `Result`.

Technically, `Result` is an enum, not a tuple.

Its simplified definition looks like this:

```
enum Result<T, E> {
    Ok(T),
    Err(E),
}
```

Let's understand the syntax:

- `enum`: Defines a type with different possible variants.
- `Result`: The type's name.
- `<T, E>`: Generic type parameters.
- `Ok(T)`: A successful result containing a value of type `T`.
- `Err(E)`: A failed result containing an error of type `E`.

This is why Rust's error handling is powerful.

The compiler makes you deal with the possibility of errors instead of silently ignoring them.

### **Why is this useful?**

Imagine calling:

```
let contents = std::fs::read_to_string("sample.txt");
```

You cannot directly assume that `contents` contains a String.

It contains a `Result<String, std::io::Error>`.

You must decide what to do with the possibility of failure.

For example:

```
match contents {
    Ok(text) => println!("{text}"),
    Err(error) => println!("Failed: {error}"),
}
```

Or use `?` to propagate the error.

**One more distinction:** `Result` is Rust's standard error-handling mechanism, but not every error is represented by `Result`. Panics, process termination, and other failure mechanisms also exist.

# **Part 8: Your original Lesson 1 project**

Now that the syntax makes more sense, let's return to our Text Statistics application.

The original code:

```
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

## **Important syntax reference**

Keep this table as a reference while learning:

| Syntax | Meaning                                                    |
| ------ | ---------------------------------------------------------- |
| `let`  | Declare a variable                                         |
| `mut`  | Allow mutation                                             |
| `fn`   | Declare a function                                         |
| `->`   | Function return type                                       |
| `::`   | Access a module or type namespace                          |
| `.`    | Access a method or field                                   |
| `&`    | Create/use a reference                                     |
| `&mut` | Mutable reference                                          |
| `?`    | Propagate an error or unwrap a successful Result           |
| `<>`   | Generic type parameters                                    |
| `()`   | Unit type / empty tuple                                    |
| `{}`   | Code block or formatting placeholder, depending on context |
| `!`    | Often identifies a macro, e.g. `println!`                  |
| `;`    | Terminate a statement                                      |
| `:`    | Type annotation or other context-dependent syntax          |

## **Cargo commands to remember**

```
cargo new text-stats
cd text-stats

cargo check
cargo run -- sample.txt
cargo build
cargo build --release
cargo fmt
cargo clippy
cargo test
```

## **Updated practical challenge**

Let's slightly expand the original challenge.

Modify the application to calculate:

1. Number of lines.
2. Number of words.
3. Number of bytes.
4. Average word length.
5. Longest word.

Requirements:

- No external libraries.
- Don't hardcode results.
- Handle empty files.
- Use meaningful variable names.
- Don't use `.unwrap()` as a shortcut.

Expected output for the sample file:

```
File: sample.txt
Lines: 2
Words: 12
Bytes: 77
Average word length: 5.5
Longest word: programming
```

# **What you should take away from Lesson 1**

**Knowledge checklist**

0 / 13 understood

Reset

Rust compiles to native machine code and uses AOT compilation.

Rust has no traditional garbage collector.

Ownership determines who is responsible for a value.

Move transfers ownership; Copy duplicates simple values.

Borrowing allows temporary access without ownership transfer.

Immutable variables cannot be reassigned.

Mutable references allow controlled modifications.

Result\<T, E> represents success or failure.

Option\<T> represents a value that may be absent.

? propagates errors.

Box\<dyn Error> is an owning pointer to a dynamically dispatched error.

Ok(()) means successful completion with no meaningful return value.

Cargo manages builds, dependencies and tests.

**For future lessons:** We'll maintain this level of explanation. Every unfamiliar Rust syntax element will be explained, and we'll connect it to C#, C, Python, or TypeScript when that helps.

One final distinction: this chat branch is our Rust Q&A space, so you can ask questions about any concept without interrupting the structured course in the other branch.