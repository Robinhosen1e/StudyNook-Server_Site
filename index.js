const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { ObjectId, MongoClient, ServerApiVersion } = require("mongodb");
const { createRemoteJWKSet, jwtVerify } = require("jose-cjs");

const uri = process.env.MONGODB_URL;
const port = process.env.PORT || 5000;

console.log("MongoDB URL exists:", !!uri);
console.log("PORT:", port);

const app = express();

app.use(cors());
app.use(express.json());

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const JWKS = createRemoteJWKSet(
  new URL(`${process.env.CLINT_URL}/api/auth/jwks`)
);

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      message: "Unauthorized",
    });
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      message: "Unauthorized",
    });
  }

  try {
    await jwtVerify(token, JWKS);
    next();
  } catch (error) {
    console.error("Token verification error:", error);

    return res.status(401).json({
      message: "Unauthorized",
    });
  }
};

async function run() {
  try {
   
    // await client.connect();

    const db = client.db('studynookee');
    const StudyNookCollection = db.collection('StudyNookCollection');
    const BookingDataCollection = db.collection('BookingDataCollection');
  


    app.get('/studynookees', async (req, res) => {
      const cursor = StudyNookCollection.find();
      const result = await cursor.toArray();
      res.json(result);
    });

    app.get("/users/:id", verifyToken, async (req, res) => {
      try {
        const { id } = req.params;

        if (!ObjectId.isValid(id)) {
          return res.status(400).json({
            message: "Invalid user ID",
          });
        }

        // Better Auth user database
        const userDb = client.db("studyNookUserData");
        const UserCollection = userDb.collection("user");

        const user = await UserCollection.findOne(
          {
            _id: new ObjectId(id),
          },
          {
            projection: {
              name: 1,
              email: 1,
              image: 1,
            },
          }
        );

        if (!user) {
          return res.status(404).json({
            message: "User not found",
          });
        }

        res.json(user);

      } catch (error) {
        console.error("User fetch error:", error);

        res.status(500).json({
          message: "Failed to get user",
        });
      }
    });

    app.post('/studynookees', verifyToken , async (req, res) => {

      const newData = req.body;
      console.log(newData);
      const result = await StudyNookCollection.insertOne(newData);
      res.json(result);
    });

    app.get('/my-listings/:ownerId' , verifyToken , async  (req , res) =>{
      const { ownerId } = req.params;

      const room = await StudyNookCollection.find({ownerId}).toArray();
      res.json(room)
    });


    app.get('/BookingDataCollection', verifyToken , async (req, res)=>{
      const data =BookingDataCollection.find();
      const results = await data.toArray();
      res.json(results);
    })

    app.post('/BookingDataCollection' , verifyToken , async (req , res)=>{
      const NewData = req.body;
      console.log(NewData);
      const resulted = await BookingDataCollection.insertOne(NewData);
      res.json(resulted);
    })


   app.patch("/BookingDataCollection/:id/cancel", verifyToken, async (req, res) => {
  try {
    const id = req.params.id;

    console.log("Cancel booking ID:", id);

    const result = await BookingDataCollection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status: "cancelled",
        },
      }
    );

    console.log("MongoDB result:", result);

    if (result.matchedCount === 0) {
      return res.status(404).send({
        success: false,
        message: "Booking not found",
      });
    }

    res.send({
      success: true,
      message: "Booking cancelled successfully",
      result,
    });

  } catch (error) {
    console.error("Cancel Error:", error);

    res.status(500).send({
      success: false,
      message: error.message,
    });
  }
});


    app.patch('/studynookees/:id',  async (req, res) => {
  
    const { id } = req.params;
    const UpdatedData = req.body;

    const result = await StudyNookCollection.updateOne(
      {_id: new ObjectId(id)}
        ,
      {$set: UpdatedData} 
       )

       res.json(result)
});

app.delete('/studynookees/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await StudyNookCollection.deleteOne({
      _id: new ObjectId(id)
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        message: "Room not found"
      });
    }

    res.json({
      message: "Room deleted successfully",
      result
    });

  } catch (error) {
    console.error("Delete room error:", error);

    res.status(500).json({
      message: "Failed to delete room"
    });
  }
});
     




    

   
    // await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);


app.get('/', (req, res) => {
  res.send('Hello, World!');
});


app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});