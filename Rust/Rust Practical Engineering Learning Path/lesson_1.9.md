# **Rust Q&A: Ownership, Traits, and Dynamic Dispatch**

These are good questions because they connect three important parts of Rust: memory management, abstraction, and polymorphism.

## **1. What happens if we pass the original variable instead of a reference?**

Let's compare the two approaches.

### **Case A: Passing the original value**

```rs
fn print_name(name: String) {
    println!("{name}");
}

fn main() {
    let name = String::from("Youssef");

    print_name(name);

    println!("{name}"); // Compiler error!
}
```

What happens here?

When you call:

```rs
print_name(name);
```

You're transferring ownership of `name` to the `print_name()` function.

Remember the ownership rules:

- Every value has one owner.
- Ownership can move between variables and functions.
- When the owner goes out of scope, the value is dropped.

Let's follow the execution:

**Step 1: Enter&#x20;**`main()`

`name` owns the String `"Youssef"`.

**Step 2: Call&#x20;**`print_name(name)`

Ownership moves from `main()` to the function parameter `name`.

**Step 3: Function finishes**

The function's parameter goes out of scope. Its String is dropped and its heap allocation is released.

**Step 4: Return to&#x20;**`main()`

Original variable is no longer usable

`main()` cannot access the moved value.

So yes, in this example, the String is freed when `print_name()` finishes, not when `main()` finishes.

The important point is that **the original variable doesn't own the String anymore**. Ownership was transferred.

### **Case B: Passing a reference**

```rs
fn print_name(name: &String) {
    println!("{name}");
}

fn main() {
    let name = String::from("Youssef");

    print_name(&name);

    println!("{name}"); // Works!
}
```

Here, `print_name()` only borrows the String.

It doesn't become its owner.

When the function finishes, its reference goes out of scope, but the original String remains owned by `main()`.

The String is released when `main()` finishes.

### **Case C: What if we pass a mutable reference?**

```rs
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

The function can modify the original String, but it still doesn't own it.

### **The important distinction**

| How you pass it | Ownership   | Can modify original? | When is value freed?         |
| --------------- | ----------- | -------------------- | ---------------------------- |
| `String`        | Transferred | Yes                  | When new owner finishes      |
| `&String`       | Borrowed    | No                   | When original owner finishes |
| `&mut String`   | Borrowed    | Yes                  | When original owner finishes |

One additional detail: Rust also allows ownership to be returned from a function. So a value isn't necessarily destroyed just because a function finishes. It is destroyed when its final owner is dropped.

## **2. What is a Trait?**

Think of a trait as a **contract that defines what a type can do**.

This is similar to an interface in C#.

For example, imagine you have three different types:

- `Dog`
- `Cat`
- `Robot`

All three might have the ability to make a sound, but they implement that ability differently.

In Rust, you can define a trait:

```rs
trait Speak {
    fn speak(&self);
}
```

Let's understand this:

- `trait`: Defines a trait.
- `Speak`: Name of the trait.
- `fn speak()`: A behavior that implementing types must provide.
- `&self`: A reference to the current instance, similar to `this` in C#.

Now let's implement it.

```rs
struct Dog;
struct Cat;

impl Speak for Dog {
    fn speak(&self) {
        println!("Woof!");
    }
}

impl Speak for Cat {
    fn speak(&self) {
        println!("Meow!");
    }
}
```

A few new things:

`struct Dog;`

This declares a unit struct, a struct with no fields.

`impl Speak for Dog`

Means: implement the `Speak` trait for the `Dog` type.

The same applies to `Cat`.

Now both types satisfy the `Speak` contract, but each has its own implementation.

### **How do we use traits?**

We can write a function that accepts any type implementing `Speak`.

```rs
fn make_it_speak<T: Speak>(animal: &T) {
    animal.speak();
}
```

Here:

- `<T>` introduces a generic type parameter.
- `T: Speak` means that `T` must implement the `Speak` trait.
- `animal: &T` means we borrow an instance of that type.

Usage:

```rs
fn main() {
    let dog = Dog;
    let cat = Cat;

    make_it_speak(&dog);
    make_it_speak(&cat);
}
```

Output:

```
Woof!
Meow!
```

The function works with different types because they share the same behavior contract.

### **Rust Traits vs C# Interfaces**

| Rust                 | C#                                    |
| -------------------- | ------------------------------------- |
| `trait Speak`        | `interface ISpeak`                    |
| `impl Speak for Dog` | `class Dog : ISpeak`                  |
| `T: Speak`           | Generic constraint `where T : ISpeak` |
| Default trait method | Default interface method              |

They are conceptually similar, although Rust traits have their own rules and capabilities.

**When are traits useful?**

- Sharing behavior across unrelated types.
- Writing reusable generic functions.
- Building extensible libraries.
- Defining abstractions for databases, storage, logging, and networking.
- Working with different implementations through a common interface.

For example, you could have different storage implementations:

```rs
trait Storage {
    fn save(&self, data: &str);
}

struct FileStorage;
struct DatabaseStorage;
```

Both can implement `Storage`, allowing other parts of your application to work with the storage abstraction instead of depending on one concrete implementation.

## **3. Dynamic Dispatch, explained simply**

Let's start with a problem.

Imagine you have a function that makes animals speak.

You have `Dog` and `Cat`, and both implement `Speak`.

But what if you want to write one function that accepts either type without knowing which type it will receive?

This is where dynamic dispatch becomes useful.

### **First: Static dispatch**

Remember our previous function?

```rs
fn make_it_speak<T: Speak>(animal: &T) {
    animal.speak();
}
```

This uses **static dispatch**.

Rust knows the concrete type at compile time.

For example:

```rs
make_it_speak(&dog);
make_it_speak(&cat);
```

The compiler generates specialized versions of the function:

- One for `Dog`.
- One for `Cat`.

This process is called **monomorphization**.

The compiler essentially generates code equivalent to:

```rs
fn make_dog_speak(animal: &Dog) {
    animal.speak();
}

fn make_cat_speak(animal: &Cat) {
    animal.speak();
}
```

These aren't necessarily the actual generated function names, but this illustrates the idea.

The important point: the compiler knows exactly which implementation to call before the program runs.

### **Now: Dynamic dispatch**

What if you want to store different animals in the same collection?

```rs
let animals: Vec<&dyn Speak> = vec![
    &dog,
    &cat,
];
```

Notice this:

```rs
&dyn Speak
```

It means a reference to some value that implements the `Speak` trait, without specifying its concrete type.

Unlike `&Dog` or `&Cat`, we don't specify the exact type.

Now:

```rs
for animal in animals {
    animal.speak();
}
```

How does Rust know whether to call the dog's or cat's implementation?

This is dynamic dispatch.

**The decision about which implementation to execute is made at runtime.**

### **But how does it actually work?**

Rust uses something called a **vtable (virtual method table)**.

Think of it as a lookup table containing pointers to the implementations of a trait's methods.

![alt text](../imgs/lesson_1/image-5.png)

A trait object such as `&dyn Speak` conceptually carries two pieces of information:

1. A pointer to the actual object.
2. A pointer to its vtable.

The vtable tells Rust which implementation to call.

This adds a small runtime indirection compared with static dispatch.

### **Static vs Dynamic dispatch**

|             | Static dispatch                  | Dynamic dispatch                      |
| ----------- | -------------------------------- | ------------------------------------- |
| Type known  | Compile time                     | Runtime                               |
| Mechanism   | Monomorphization                 | VTable                                |
| Performance | Usually slightly cheaper         | Small dispatch overhead               |
| Flexibility | Concrete types per instantiation | Different types through one interface |
| Rust syntax | `T: Speak`                       | `dyn Speak`                           |

### **When should you use each?**

**Use static dispatch when:**

- You know the types you're working with.
- You want maximum optimization opportunities.
- You're writing performance-sensitive generic code.

**Use dynamic dispatch when:**

- You need to work with different types through one interface.
- You want heterogeneous collections.
- You need runtime flexibility, such as selecting implementations through configuration or plugins.

One important clarification: dynamic dispatch isn't inherently bad or slow. The overhead is often negligible compared with the flexibility it provides.

## **4. A quick knowledge check**

Before continuing with the course, try these three questions.

**1. You pass a String directly into a function. What happens to ownership?**

The function borrows it automatically

Ownership moves to the function

Rust always clones it

**Correct**

Passing a String by value moves ownership unless you explicitly clone it or use another ownership pattern.

**2. What is a Rust trait most similar to in C#?**

A class

An interface

A namespace

**Correct**

A trait defines behavior that types can implement, much like a C# interface.

**3. What does dyn Speak enable?**

Compile-time specialization only

Runtime selection of the trait implementation

Automatic cloning

**Correct**

A trait object uses dynamic dispatch, typically through a vtable, to select the implementation at runtime.

Check answers

**Score: 3/3**

One final note: your message had a fourth numbered item without a question, so I covered the first three.