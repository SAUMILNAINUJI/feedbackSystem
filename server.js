const express = require('express');
const app = express();
const path = require('path');
const cookieParser = require('cookie-parser');
const usermodel = require('./models/user');
const feedbackmodel = require('./models/feedback');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { error } = require('console');
const upload = require('./config/multer');
// const user = require('./models/user');
const { exec } = require("child_process");


app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));


app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
});


app.get("/", (req, res) => {
    res.render("login");
});

app.get("/signup", (req, res) => {
    res.render("signup");
});

app.post("/signup", async (req, res) => {
    //  res.render("signup");
    let { role, name, email, password, branch } = req.body;
    let user = await usermodel.findOne({ email: email });
    if (user) {
        return res.status(400).json({ message: "User already exists" });
    }

    // Basic validation
    if (!role || !name || !email || !password || !branch) {
        return res.status(400).json({ message: "All fields are required" });
    }


    let newUser = new usermodel({
        role,
        name,
        branch,
        email,
        password: bcrypt.hashSync(password, 10),
        profilepic: 'default.png'
    });
    await newUser.save();

    // res.status(201).json("User registered successfully");
    res.redirect("/login");

});

app.get("/login", preventLoggedInAccess, (req, res) => {

    res.render("login", { error: null });
});

app.post("/login", async (req, res) => {
    const { role, email, password } = req.body;
    if (!role || !email || !password) return res.status(400).send("All fields are required");

    const user = await usermodel.findOne({ email });
    if (!user) return res.status(400).send("Invalid credentials");

    const valid = await bcrypt.compare(password, user.password)
    const valid2 = user.role === role;
    if (!valid || !valid2) {
        return res.render('login', {
            error: 'Invalid credentials'
        });

    }

    const token = jwt.sign({ email: user.email, id: user._id, role: user.role, name: user.name, branch: user.branch }, "your-secret-key");
    res.cookie("token", token, { httpOnly: true });


    if (user.role === "Faculty") {
        res.redirect("/profile/faculty?success=Faculty logged in successfully");
    } else {
        res.redirect("/profile?success=Student logged in successfully");
    }
});


// app.get("/profile", isLoggedIn, (req, res) => {

//     res.render("profile", { user: req.user });
// });

// app.get("/profile", isLoggedIn, (req, res) => {
//     if (req.user.role === "Faculty") {
//         res.render("facultyProfile", { user: req.users });
//     } else if (req.user.role === "Student") {
//         res.render("studentProfile", { user: req.user });
//     } else {
//         res.send("Invalid Role");
//     }
// });



// old route for profile not working with profile pics beacuse req.user from token has no profilepic field
// app.get("/profile", isLoggedIn, async (req, res) => {
//     console.log(req.user);
//     if (req.user.role === "Student") {
//         const faculties = await usermodel.find({ role: 'Faculty' });
//         console.log(req.user.profilepic)
//         res.render("studentProfile", { user: req.user, faculties });
//     } else if (req.user.role === "Faculty") {
//         res.redirect("/profile/faculty");
//     } else {
//         res.send("Invalid Role");
//     }
// });

//new route for profile working with profile pics
app.get("/profile", isLoggedIn, async (req, res) => {
    try {
        // Fetch full user from DB by ID
        const userFromDb = await usermodel.findById(req.user.id);

        if (!userFromDb) {
            return res.status(404).send("User not found");
        }

        if (userFromDb.role === "Student") {
            const faculties = await usermodel.find({ role: 'Faculty', branch: userFromDb.branch });
            const successMessage = req.query.success;

            res.render("studentProfile", { user: userFromDb, faculties, success: successMessage });
        } else if (userFromDb.role === "Faculty") {

            res.redirect("/profile/faculty");

        } else {
            res.send("Invalid Role");
        }
    } catch (error) {
        console.error(error);
        res.status(500).send("Internal Server Error");
    }
});


function preventLoggedInAccess(req, res, next) {
    const token = req.cookies.token;

    if (token) {
        try {
            jwt.verify(token, "your-secret-key");
            return res.redirect("/profile");  // Already logged in → go to profile
        } catch (e) {
            return next(); // Invalid or expired token → allow access
        }
    }
    next(); // No token → allow access
}


function isLoggedIn(req, res, next) {
    if (!req.cookies.token) {
        return res.redirect("/login");
    }

    // try {
    //     let data = jwt.verify(req.cookies.token, "your-secret-key");
    //     req.user = data;
    //     next();
    // } catch (e) {
    //     res.redirect("/login");
    // }

    try {
        if (!req.cookies.token) {
            return res.redirect("/login?error=Session expired, please login again");
        }
        let data = jwt.verify(req.cookies.token, "your-secret-key");
        req.user = data;
        next();
    } catch (e) {
        return res.redirect("/login?error=Session expired, please login again");
    }
}

// old route for faculty profile not working with profile pics because req.user from token has no profilepic field
// app.get("/profile/faculty", isLoggedIn, async (req, res) => {
//     if (req.user.role === "Faculty") {
//         const users = await usermodel.find({ role: 'Student' });
//         const feedbacks = await feedbackmodel.find({ facultyName: req.user.name });

//         res.render("facultyProfile", { user: req.user, users, feedbacks });
//     } else {
//         res.send("Unauthorized — only faculty can view this page");
//     }
// });



// new route for faculty profile working with profile pics
// app.get("/profile/faculty", isLoggedIn, async (req, res) => {
//     try {
//         // Fetch the full faculty record from DB
//         const facultyFromDb = await usermodel.findById(req.user.id);

//         if (!facultyFromDb) {
//             return res.status(404).send("Faculty not found");
//         }

//         // Fetch students and feedbacks
//         const users = await usermodel.find({ role: 'Student', branch: facultyFromDb.branch });
//         const feedbacks = await feedbackmodel.find({ facultyName: facultyFromDb.name });
//         const successMessage = req.query.success;


//         // Render the dashboard with full faculty data
//         res.render("facultyProfile", { user: facultyFromDb, users, feedbacks, success: successMessage });

//     } catch (err) {
//         console.error("Error loading faculty dashboard:", err);
//         res.status(500).send("Internal Server Error");
//     }
// });



// new route of showing feedback with average rating 
app.get("/profile/faculty", isLoggedIn, async (req, res) => {
    try {
        const facultyFromDb = await usermodel.findById(req.user.id);
        if (!facultyFromDb) return res.status(404).send("Faculty not found");

        const users = await usermodel.find({ role: 'Student', branch: facultyFromDb.branch });
        const feedbacks = await feedbackmodel.find({ facultyName: facultyFromDb.name });
        const successMessage = req.query.success;

        const ratings = feedbacks.map(fb => fb.rating);

        let average = "0";
        if (ratings.length > 0) {
            const command = process.platform === "win32"
                ? `average.exe ${ratings.join(" ")}`
                : `./average ${ratings.join(" ")}`;

            await new Promise((resolve, reject) => {
                exec(command, (error, stdout, stderr) => {
                    if (error) {
                        console.error("C Program Error:", error);
                        return resolve();
                    }
                    average = stdout.trim();
                    resolve();
                });
            });
        }

        res.render("facultyProfile", {
            user: facultyFromDb,
            users,
            feedbacks,
            success: successMessage,
            average
        });

    } catch (err) {
        console.error("Error loading faculty dashboard:", err);
        res.status(500).send("Internal Server Error");
    }
});




//API to get feedbacks for a faculty member
// app.post("/api/feedback", isLoggedIn, async (req, res) => {
//     const { facultyName, feedback, rating } = req.body;
//     const studentName = req.user.name;
//     const newFeedback = new feedbackmodel({ studentName, facultyName, feedback, rating });
//     await newFeedback.save();
//     res.json({ success: true, message: "Feedback Submitted Successfully" });
// });



//Route to handle feedback submission
app.post("/feedback", isLoggedIn, async (req, res) => {

    const { facultyName, feedback, rating } = req.body;
    const studentName = req.user.name;
    const newFeedback = new feedbackmodel({ studentName, facultyName, feedback, rating });
    await newFeedback.save();
    // console.log(newFeedback);
    res.redirect("/profile");

    // res.redirect("/profile?success=Feedback submitted successfully");


});




// app.get("/feedbacks",isLoggedIn,async (req,res)=>{
//     if(req.user.role==="Faculty"){
//         const feedbacks=await feedbackmodel.find({facultyName:req.user.name});
//         res.render("feedbacks",{user:req.user,feedbacks});
//     }else{
//         res.send("Unauthorized — only faculty can view this page");
//     }
// });

app.post("/profile/upload-photo", isLoggedIn, upload.single("image"), async (req, res) => {
    let user = await usermodel.findById(req.user.id);
    console.log(req.file);
    user.profilepic = req.file.filename;
    await user.save();
    res.redirect("/profile");

});
// app.get("/logout", (req, res) => {
//     // res.cookie("token", "");
//     // res.clearCookie("token");
//     // res.redirect("/login");
//     // res.clearCookie("token", "", { expires: new Date(0), httpOnly: true });

//     res.clearCookie("token");
//     return res.redirect("/login");

//     // res.redirect("/login");
// });

app.get("/logout", (req, res) => {
    res.clearCookie("token", {
        httpOnly: true,
        secure: false,  // change to true if using HTTPS
        sameSite: "strict"
    });
    return res.redirect("/login?success=Logged out successfully");
});



app.listen(3000, () => {
    console.log("Server is running on port 3000");
})