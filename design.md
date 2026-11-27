# **Part A : Description Of This App**



* This app serves students to find and sign up to workshops reserving seats for available places.
* In this app You will be introduced to a login/sign up page.
* After creating an account and logging in, you will be redirected to a dashboard with options to get/ checkout all available workshops even full ones, If you didn't login a pop up alert will be sent.
* Once you click or choose on a workshop you will be able to see the workshop room and  the number of available seats, if available reserve a seat.
* The number of seats should automatically update on your screen.
* Of course one of the main problem of the app is two users booking a final seat it should automatically check the availability after each book up and immediately refresh it, solutions will be explored later in the technical part.
* After each work your sign up list will be saved even upon the restart of the server.

# 

# **Part B : Technical Description**

* Our project will have a 3 nested folder structure :

  * config folder containing the SQLite database setup and connection configuration
  * a middleware folder containing authentication.js and other useful middleware
  * a pages folder containing all the pages needed in this project : login.html / index.html /admin.html
  * in the main folder we will have server.js (containing our endpoints for the backend) app.js (dynamically manipulating the frontend and html files) alongside .env file 
  * and style.css working on designing both login.html and index.html and admin.html



* dotenv file in the main project :

  * contain the port number and all databse required variables.  





* db.js in config folder

  * where the configuration for the database SQLite will go : create tables users (name password and hwat workshop they are signed in name or workshop id) where signed up user will go and the table workshopDetails.
  * The SQLITE workshopDetails starter table contains these workshops and begins with no bookings.

    * ID Workshop Room Capacity
    * 1 Podcast Recording Studio A 2
    * 2 Portrait Photography Lab 2 1
    * 3 Digital Illustration Lab 4 0
  * in db.js create a connection adn a connectDb() function that creates the conections then export it.



* Login.html (in the pages folder):

  * In this page it will have 2 input fields with 2 labels (username and password) later on they will be used for sign up endpoint in the backend in server.js.
  * The styling will be done in style.css and will be referenced in login.html
  * Also this page will reference the script for app.js to handle the redirection after a successful login.



* index.html in pages folder  :

  * At first this will have an H1 welcoming header with a button to display all available workshops even full one. This will be linked to the endpoint in server.js through app.js that will fetch all the data from the SQLite database\*\*.\*\*
  * Once the fetching happens and login is successful this page should display the workshops information from room number and capacity left with the a button to sign up to a workshop that automatically decreases the capacity.
  * Add a button named admin linked to an enpoint get that will redirect us to admin.html.



* admin.html in the pages folder :

  * just a page displaying every seat reserved in all the workshops use a table name of the workshop the id of the worksghop and how many seats are taken and by who.



* authentication.js in middleware folder:

  * create function authenticated that checks wether the req.body passed from the endpoint app.post("/signup") from the index.html input labels (username and password) are true if yes  use the middleware parameter next() if no return alert pop up "uncssucsessful.
  * export the function



* server.js in main folder

  * import: express from the express package and the authenticate from the middleware file authenticate.js and the connectDb from db.js in config folder
  * create app object using const app = express();
  * create endpoint app.post ("/signup",(req,res)=>{}) that will take body param requ.body (username and password use object deconstruction to do so) from the input fields and save them to the database users table.
  * create endpoint app.post("/login", authenticate,(req,res)=>{}) that will use the middleware and get the body param requ.body (username and password using object deconstruction) yo check wether equal to db or not upon login successful redirect to index.html.
  * create endpoint app.get("/getWorkshops, (req,res)=>{}) that gets from the databse all  workshops and displays all details (room and capacity)
  * create endpoint app.post("/registerWorkshop, (req,res)=>{}) gets capacity from db corresponding table and the new capacity will be saved in the post using capacity=capacity-1 also update the user table in db with the name of the workshop or id of it;
  * last enpoint app.get("/workshop details" (req,res){}) gets how m,any are registered in a workshop and name if available using the connction to the database to get the workshop name in the user tbale



* app.js in main project folder :

  * links all enpoints to corresponding htmls using async/await wioth fetch





This will be don using type: "module" NOT commonjs accuretly execute everything i detailed

