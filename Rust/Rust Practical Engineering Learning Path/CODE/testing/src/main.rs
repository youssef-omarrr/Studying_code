use std::collections::HashMap;

fn main() {
    println!("Hello, world!\n");

    strings_chapter();

    vector_chapter();

    hashmap_chapter();

}

/* ============================================================== */
fn strings_chapter(){
    println!("> Chpater 1. Strings");
    println!("--------------------------\n");

    // 1.1. 'String' is owned, and expandable text
    let mut name = String::from("Dani"); // stored in heap
    name.push_str(" Olmo");

    println!("{}\n", {name.clone()});


    // you can also create one using '.to_string()' -> both create an OWNED string
    let _name_2 = "Dani".to_string();

    // 1.2. '&str' is a BORROWED string slice
    let _name_3 = "Dani"; // notice no String::from() or to_string() funcitons, just a pure string in ""
    // here name_3 is &str -> DOES NOT OWN THE TEXT
    
    // borrowing a portion of an owned string
    let first_name = &name[0..4]; // select from 0 to 4, with 4 being excluded
    let last_name = &name[5..=8]; // inclusive

    println!(">> String indexing:");
    println!("{}", {first_name});
    println!("{}", {last_name});

    println!("\n=======================================================\n");
}

/* ============================================================== */
fn vector_chapter(){
    println!("> Chapter 2. vectors");
    println!("--------------------------\n");

    let mut numbers: Vec<i32> = Vec::new();

    numbers.push(10);
    numbers.push(20);
    numbers.push(30);

    println!("Normal print -> {:?}", numbers);
    println!("pretty print -> {:#?}", numbers);

    let numbers_2 = vec![10, 20, 30];
    println!("\n>> RUST is zero indexed! -> {}", numbers_2[0]);

    // This causes a runtime panic because the index does not exist.
    // println!("{}", numbers_2[10]);

    // a safer way to get an index is using 'get()' as it returns Option<&T>
    println!("\n>> Using get() to get an undefined index:");
    match numbers_2.get(10){
        Some(value) => println!("{value}"),
        None => println!("Index does NOT exist!")
    }

    // iterating through a vector
    println!("\n>> iterating over a vector");
    for num in &numbers { // &numbers not just numbers so we can use it later (without it it is just consumed)
        println!("{num}");
    }
    println!("{:?}", numbers); // error if not &numbers at the for loop


    // modifying elements in the vector
    println!("\n>> modifying elements over a vector");
    for num in &mut numbers{
        *num += 5 // notice how we used * to 'dereference' the borrowed variable
    }
    println!("{:?}", numbers);
    println!("\n=======================================================\n");

}

/* ============================================================== */
fn hashmap_chapter(){
    println!("> Chapter 3. HashMaps");
    println!("--------------------------\n");

    let mut ages = HashMap::new();

    ages.insert("Youssef", 24);
    ages.insert("Ahmed", 27);
    ages.insert("Omar", 22);
    ages.insert("Ahmed", 20);

    println!("{:?}", ages);
    println!("{:#?}", ages);
}

