# **Lesson 2: Rust Collections, Strings, and Slices**

In Lesson 1, you built a small CLI application and learned the basics of ownership, borrowing, `Result`, and error propagation.

Now we'll go deeper into how Rust stores and manages collections of data.

**What you'll learn:**

1. `String` vs `&str`
2. `Vec<T>`: dynamically sized collections
3. `HashMap<K, V>`: key-value storage
4. Slices and references
5. Iterating over collections
6. How ownership and borrowing work with collections
7. A practical word-frequency analyzer

## **1.&#x20;**`String`**&#x20;vs&#x20;**`&str`

This is one of the most important distinctions in Rust.

Both represent text, but they have different ownership and storage characteristics.

### `String`**: owned, growable text**

```rust
let mut name = String::from("Youssef");

name.push_str(" Omar");

println!("{name}");
```

Output:

```text
Youssef Omar
```

What is happening?

- `String::from("Youssef")` creates an owned `String`.
- The string's contents are stored in **heap-allocated** memory.
- `mut` allows us to modify the string.
- `.push_str()` appends text to the existing string.

A `String` owns its contents, meaning it is responsible for *managing that memory*.

You can also create one using:

```rust
let name = "Youssef".to_string();
```

Both approaches create an owned `String`.

### `&str`**: borrowed string slice**

```rust
let name = "Youssef";
```

Here, `name` is an `&str`.

An `&str` is a reference to a sequence of UTF-8 bytes representing text. It does not own the text.

For a string literal like `"Youssef"`, the underlying text is stored in the program's binary, so it has a `'static` lifetime.

You can also borrow a portion of an owned `String`:

```rust
let name = String::from("Youssef Omar");

let first_name = &name[0..7];

println!("{first_name}");
```

Output:

```text
Youssef
```

Here:

- `name` owns the complete string.
- `first_name` borrows part of it.
- `0..7` selects a byte range, with the end excluded.
- if `0..=7` then this is an inclusive byte range.

### **Comparison**

| Feature          | `String`                    | `&str`                        |
| ---------------- | --------------------------- | ----------------------------- |
| Owns text        | Yes                         | No                            |
| Growable         | Yes                         | No                            |
| Heap allocation  | Owns heap storage           | Depends on what it references |
| Mutable contents | Yes, if mutably borrowed    | No, through a normal `&str`   |
| Common use       | Creating and modifying text | Reading and passing text      |

### **When should you use each?**

Use `String` when:

- You need to create text dynamically.
- You need to modify or append text.
- You need to own text beyond the lifetime of its original source.

Use `&str` when:

- You only need to read text.
- You want to pass text into a function without taking ownership.
- You want to avoid unnecessary allocations.

For example:

```rust
fn print_name(name: &str) {
    println!("{name}");
}

fn main() {
    let owned_name = String::from("Youssef");

    print_name(&owned_name);
    print_name("Ahmed");
}
```

Notice something interesting: the same function accepts both a `String` borrowed as `&str` and a string literal.

This is extremely useful when designing Rust APIs.

## **2.&#x20;**`Vec<T>`**: Dynamic Arrays**

A `Vec<T>` is Rust's growable array.

If you've used C#, think of `List<T>`.

If you've used C++, think of `std::vector<T>`.

```rust
let mut numbers: Vec<i32> = Vec::new();

numbers.push(10);
numbers.push(20);
numbers.push(30);

println!("{:?}", numbers);
```

Output:

```text
[10, 20, 30]
```

Let's break down the syntax:

- `Vec<i32>` means a vector containing `i32` values.
- `Vec::new()` creates an empty vector.
- `.push()` appends an element.
- `{:?}` uses the Debug formatting trait to display the vector.

You can also initialize a vector using the `vec!` macro:

```rust
let numbers = vec![10, 20, 30];
```

### **Accessing elements**

There are two common approaches.

**Approach 1: Indexing**

```rust
let numbers = vec![10, 20, 30];

println!("{}", numbers[1]);
```

Output: `20`

But be careful:

```rust
println!("{}", numbers[10]);
```

This causes a runtime panic because the index does not exist.

**Approach 2:&#x20;**`.get()`

```rust
let numbers = vec![10, 20, 30];

match numbers.get(10) {
    Some(value) => println!("{value}"),
    None => println!("Index does not exist"),
}
```

This is safer because `.get()` returns an `Option<&T>`.

- `Some(value)` means the element exists.
- `None` means the index is out of bounds.

You already encountered `Option` in Lesson 1. Here you can see why it's useful in real applications.

### **Iterating over a vector**

```rust
let numbers = vec![10, 20, 30];

for number in &numbers {
    println!("{number}");
}
```

Why `&numbers` instead of `numbers`?

Because we are borrowing the vector instead of consuming it.

This allows us to use it afterward:

```rust
for number in &numbers {
    println!("{number}");
}

println!("{:?}", numbers);
```

If we wrote `for number in numbers`, the loop would consume the vector by value, making the original binding unavailable afterward.

### **Modifying elements**

```rust
let mut numbers = vec![10, 20, 30];

for number in &mut numbers {
    *number += 5;
}

println!("{:?}", numbers);
```

Output:

```text
[15, 25, 35]
```

Important syntax:

- `&mut numbers` creates a mutable borrow of the vector.
- `number` is a mutable reference to an element.
- `*number` dereferences that reference to access the actual value.
- `+= 5` modifies the original element.

The `*` here is called the dereference operator.

## **3.&#x20;**`HashMap<K, V>`**: Key-Value Storage**

A `HashMap` stores key-value pairs.

Think of:

- Python's `dict`
- C#'s `Dictionary<TKey, TValue>`
- JavaScript's `Map`

Example:

```rust
use std::collections::HashMap;

fn main() {
    let mut ages = HashMap::new();

    ages.insert("Youssef", 24);
    ages.insert("Ahmed", 27);
    ages.insert("Omar", 22);

    println!("{:?}", ages);
}
```

Here:

- `HashMap::new()` creates an empty map.
- `.insert(key, value)` adds a key-value pair.
- Keys must be unique.
- Inserting an existing key replaces its value.

### **Accessing values**

```rust
let age = ages.get("Youssef");

println!("{:?}", age);
```

The return type is `Option<&V>`.

Why a reference?

Because the map owns its values. `.get()` gives you temporary access without transferring ownership.

You can also provide a default:

```rust
let age = ages.get("Youssef").copied().unwrap_or(0);
```

Breaking this down:

1. `.get()` returns `Option<&i32>`.
2. `.copied()` converts `Option<&i32>` into `Option<i32>` because `i32` implements `Copy`.
3. `.unwrap_or(0)` returns the value or `0` if the key doesn't exist.

### **Updating values**

```rust
ages.insert("Youssef", 25);
```

This replaces the previous value.

You can also update values using mutable access:

```rust
if let Some(age) = ages.get_mut("Youssef") {
    *age += 1;
}
```

`get_mut()` returns `Option<&mut V>`.

This gives you a mutable reference to the value stored inside the map.

## **4. Slices: Accessing Part of a Collection**

A slice is a borrowed view into a contiguous sequence of elements.

You've already seen string slices with `&str`. The same concept works with vectors.

```rust
let numbers = vec![10, 20, 30, 40, 50];

let first_three = &numbers[0..3];

println!("{:?}", first_three);
```

Output:

```text
[10, 20, 30]
```

The type of `first_three` is `&[i32]`.

Let's understand the syntax:

- `&` means we are borrowing.
- `[i32]` represents a sequence of `i32` values.
- `&[i32]` is a reference to a slice.
- `0..3` selects indices 0, 1, and 2.

Unlike a `Vec`, a slice doesn't own the underlying elements or control their allocation.

### **Why are slices useful?**

They allow functions to accept different collection types without requiring ownership.

Consider:

```rust
fn calculate_sum(numbers: &[i32]) -> i32 {
    numbers.iter().sum()
}

fn main() {
    let numbers = vec![10, 20, 30];

    let result = calculate_sum(&numbers);

    println!("{result}");
}
```

The function accepts `&[i32]`, not `&Vec<i32>`.

That means it can accept a vector or an array:

```rust
let vector = vec![10, 20, 30];
let array = [10, 20, 30];

calculate_sum(&vector);
calculate_sum(&array);
```

This is an important API design principle: accept the most general borrowed type that satisfies your needs.

## **5. Iterators: Processing Collections**

Rust iterators are a major part of writing clean and efficient code.

Instead of manually managing indexes, you describe how to process elements.

Consider:

```rust
let numbers = vec![1, 2, 3, 4, 5];

let doubled: Vec<i32> = numbers
    .iter()
    .map(|number| number * 2)
    .collect();

println!("{:?}", doubled);
```

Output:

```text
[2, 4, 6, 8, 10]
```

Let's understand each part.

`.iter()`

Creates an iterator that borrows elements from the collection.

`.map()`

Transforms each element into another value.

`|number| number * 2`

This is a closure, Rust's syntax for an anonymous function.

Comparable to:

```rust
number => number * 2
```

`.collect()`

Consumes the iterator and collects its results into a collection.

The type annotation `Vec<i32>` tells Rust what collection to create.

### **More useful iterator methods**

```rust
let numbers = vec![1, 2, 3, 4, 5];

let even_numbers: Vec<i32> = numbers
    .iter()
    .filter(|number| *number % 2 == 0)
    .copied()
    .collect();
```

Output:

```text
[2, 4]
```

- `.filter()` keeps elements that satisfy a condition.
- `.copied()` copies the referenced `i32` values.
- `.collect()` creates a new vector.

Other useful methods:

| Method         | Purpose                           |
| -------------- | --------------------------------- |
| `.map()`       | Transform elements                |
| `.filter()`    | Keep matching elements            |
| `.find()`      | Find the first matching element   |
| `.any()`       | Check whether any element matches |
| `.all()`       | Check whether all elements match  |
| `.count()`     | Count elements                    |
| `.sum()`       | Calculate the sum                 |
| `.collect()`   | Build a collection                |
| `.enumerate()` | Include each element's index      |

One important detail: iterators are lazy. Calling `.map()` or `.filter()` alone does not process all elements. Processing happens when you use a consuming operation such as `.collect()`, `.sum()`, or `.count()`.

## **6. Practical Project: Word Frequency Analyzer**

Now let's combine everything.

We'll build a small program that reads a file and counts how frequently each word appears.

Example input:

```text
Rust is fast
Rust is powerful
Rust is fun
```

Expected output:

```text
rust: 3
is: 3
fast: 1
powerful: 1
fun: 1
```

### **Implementation**

```rust

use std::{collections::HashMap, env, fs, error::Error};

fn main() -> Result<(), Box<dyn Error>> {
    let path = env::args()
        .nth(1)
        .ok_or("Usage: cargo run -- <file>")?;

    let contents = fs::read_to_string(path)?;

    let mut frequencies: HashMap<String, usize> = HashMap::new();

    for word in contents.split_whitespace() {
        let word = word.to_lowercase();

        *frequencies.entry(word).or_insert(0) += 1;
    }

    for (word, count) in &frequencies {
        println!("{word}: {count}");
    }

    Ok(())
}

```

### **The important new syntax:&#x20;**`entry()`

This line is worth understanding:

```rust
*frequencies.entry(word).or_insert(0) += 1;
```

Let's break it down.

**1.&#x20;**`.entry(word)`

Looks up the key in the HashMap and gives you an entry representing that key.

**2.&#x20;**`.or_insert(0)`

- If the key already exists, gives you a mutable reference to its existing value.
- If it doesn't exist, inserts `0` and gives you a mutable reference to the new value.

**3.&#x20;**`*`

Dereferences the mutable reference so we can modify the actual value.

**4.&#x20;**`+= 1`

Increments the frequency.

In other words, this single line means:

> If the word exists, increment its count. Otherwise, insert it with a count of 1.

This is a common Rust pattern for frequency counters, statistics, and aggregation.

### **One limitation**

The current implementation treats `"rust"` and `"rust,"` as different words because punctuation isn't removed.

That's something you'll improve in the exercise.

## **7. When to use what?**

| Type           | Use case               | Similar concept         |
| -------------- | ---------------------- | ----------------------- |
| `String`       | Owned, modifiable text | C# `string`             |
| `&str`         | Borrowed text          | String view             |
| `Vec<T>`       | Growable sequence      | C# `List<T>`            |
| `HashMap<K,V>` | Key-value lookup       | Python `dict`           |
| `&[T]`         | Borrowed sequence      | Array/span view         |
| Iterator       | Processing sequences   | LINQ / JS array methods |

## **8. Your practical exercise**

Extend the Word Frequency Analyzer.

Requirements:

1. Convert all words to lowercase.
2. Remove punctuation so `"Rust,"` and `"rust"` count as the same word.
3. Print the total number of words.
4. Print the number of unique words.
5. Print the most frequent word and its count.
6. Handle an empty file without panicking.

Constraints:

- No external crates.
- Don't use `.unwrap()`.
- Keep the implementation reasonably simple.

**Hint:** Look into `char::is_alphanumeric()`, `HashMap::len()`, and iterator methods.

## **9. Understanding quiz**

Answer these 8 questions after working through the lesson.

**Q1. What is the main difference between&#x20;**`String`**&#x20;and&#x20;**`&str`**?**

A. `String` is immutable, `&str` is mutable.\
B. `String` owns its text, `&str` borrows text.\
C. `&str` always allocates heap memory.\
D. They are exactly the same.

**Q2. What happens here?**

```rust
let mut names = vec!["Alex", "John"];
names.push("Sarah");
```

A. Compile error\
B. The vector now contains three elements.\
C. The original vector is replaced.\
D. `push()` returns a new vector.

**Q3. What does&#x20;**`.get(10)`**&#x20;return if the element doesn't exist?**

A. `None`\
B. `0`\
C. Panic\
D. `null`

**Q4. What does&#x20;**`&[i32]`**&#x20;represent?**

A. An owned vector\
B. A mutable vector\
C. A borrowed slice of `i32` values\
D. A HashMap

**Q5. What does&#x20;**`.iter()`**&#x20;do on a vector?**

A. Deletes its elements.\
B. Creates an iterator that borrows its elements.\
C. Transfers ownership.\
D. Creates a new vector.

**Q6. What does&#x20;**`.collect()`**&#x20;do?**

A. Sorts elements.\
B. Deletes duplicates.\
C. Collects iterator output into a collection.\
D. Converts everything into a String.

**Q7. What does&#x20;**`.or_insert(0)`**&#x20;do?**

A. Always replaces the existing value with 0.\
B. Inserts 0 only if the key doesn't exist.\
C. Removes the key if it exists.\
D. Returns `None` if the key exists.

**Q8. What is the output?**

```rust
let numbers = vec![1, 2, 3];

let result: Vec<i32> = numbers
    .iter()
    .map(|n| n * 2)
    .collect();

println!("{:?}", result);
```

A. `[1, 2, 3]`\
B. `[2, 4, 6]`\
C. `[1, 4, 9]`\
D. Compile error
