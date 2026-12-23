fn main() {
    println!("Hello, world!");

    // 'String' is owned, and expandable text
    let mut name = String::from("Dani"); // stored in heap
    name.push_str(" Olmo");

    println!("{}", {name.clone()});


    // you can also create one using '.to_string()' -> both create an OWNED string
    let _name_2 = "Dani".to_string();

    // '&str' is a BORROWED string slice
    let _name_3 = "Dani"; // notice no String::from() or to_string() funcitons, just a pure string in ""
    // here name_3 is &str -> DOES NOT OWN THE TEXT
    
    // borrowing a portion of an owned string
    let first_name = &name[0..4]; // select from 0 to 4, with 4 being excluded
    let last_name = &name[5..=8]; // inclusive

    println!("{}", {first_name});
    println!("{}", {last_name});

}
