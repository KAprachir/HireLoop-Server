require('dotenv').config()
const express = require('express')
const cors = require('cors')
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb')

const port = process.env.PORT || 5000
const app = express()

// Middleware Configuration Matrix
app.use(cors())
app.use(express.json())

app.get('/', (req, res) => {
  res.send('HireLoop backend operational engine.')
})

const uri = process.env.MONGO_DB_URI

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true
  }
})

async function run () {
  try {
    await client.connect()

    const database = client.db('hireloop-db')
    const jobCollections = database.collection('jobs')
    const companyCollections = database.collection('companies')
    const userCollections = database.collection('user')
    const applicationCollections = database.collection('applications')
    const plansCollections = database.collection('plans')
    const subscriptionsCollection = database.collection('subscriptions')
    const sessionCollection = database.collection('session')

    //verification related
    const verifyToken = async (req, res, next) => {
      console.log('headers', req.headers)
      const authHeader = req.headers?.authorization
      if (!authHeader) {
        return res.status(401).send({ message: 'unauthorized access' })
      }
      const token = authHeader.split(' ')[1]

      if (!token) {
        return res.status(401).send({ message: 'unauthorized access' })
      }

      const query = { token: token }
      const session = await sessionCollection.findOne(query)
      console.log(session)
      const userId = session.userId

      const userQuery = {
        _id: userId
      }

      const user = await userCollections.findOne(userQuery)
      req.user = user
      next()
    }

    const verfySeeker = async (req, res, next) => {
      if (req.user?.role !== 'seeker') {
        return res.status(403).send({ message: 'forbidden access' })
      }
      next()
    }

    const verifyAdmin = async (req, res, next) => {
      if (req.user?.role !== 'admin') {
        return res.status(403).send({ message: 'forbidden access' })
      }
      next()
    }
    const verifRecruiter = async (req, res, next) => {
      if (req.user?.role !== 'recruiter') {
        return res.status(403).send({ message: 'forbidden access' })
      }
      next()
    }

    // --- USERS API VERTICAL ---
    app.get('/api/users', async (req, res) => {
      try {
        const cursor = userCollections.find().skip(3)
        const result = await cursor.toArray()
        res.send(result)
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    // --- JOBS API VERTICAL ---
    app.get('/api/jobs', async (req, res) => {
      try {
        const query = {}
        if (req.query.companyId) query.companyId = req.query.companyId
        if (req.query.status) query.status = req.query.status

        const cursor = jobCollections.find(query)
        const result = await cursor.toArray()
        res.send(result)
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    app.get('/api/jobs/:id', async (req, res) => {
      try {
        const id = req.params.id
        const query = { _id: new ObjectId(id) }
        const result = await jobCollections.findOne(query)
        res.send(result)
      } catch (err) {
        res.status(500).send({
          error: true,
          message: 'Invalid or non-existent Job ID format.'
        })
      }
    })

    // FIX 1: Added mandatory 'async' and 'await' to catch job mutations safely
    app.post('/api/jobs', async (req, res) => {
      try {
        const job = req.body
        const newjob = {
          ...job,
          createdAt: new Date()
        }
        const result = await jobCollections.insertOne(newjob)
        res.status(201).send(result)
      } catch (err) {
        res.status(400).send({ error: true, message: err.message })
      }
    })

    // --- APPLICATIONS API VERTICAL ---
    app.get('/api/applications', verifyToken, verfySeeker, async (req, res) => {
      try {
        const query = {}
        if (req.query.applicantId) {
          query.applicantId = req.query.applicantId
          console.log(req.user, req.query.applicantId)
          if (req.user._id.toString()) {
            return res.status(403).send({ message: 'forbidden access' })
          }
        }

        if (req.query.jobId) query.jobId = req.query.jobId

        const cursor = applicationCollections.find(query)
        const result = await cursor.toArray()
        res.send(result)
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    app.post('/api/applications', async (req, res) => {
      try {
        const application = req.body
        const result = await applicationCollections.insertOne({
          ...application,
          appliedAt: new Date()
        })
        res.status(201).send(result)
      } catch (err) {
        res.status(400).send({ error: true, message: err.message })
      }
    })

    // --- COMPANIES API VERTICAL ---
    app.get('/api/companies', verifyToken, async (req, res) => {
      try {
        const cursor = companyCollections.find()
        const result = await cursor.toArray()
        res.send(result)
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    app.get('/api/my/companies', async (req, res) => {
      try {
        const query = {}
        if (req.query.recruiterId) query.recruiterId = req.query.recruiterId

        const result = await companyCollections.findOne(query)
        res.send(result || {})
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    // FIX 2: Added mandatory 'async' and 'await' to catch company registration writes
    app.post('/api/companies', async (req, res) => {
      try {
        const company = req.body
        const newcompany = {
          ...company,
          status: company.status || 'Pending',
          createdAt: new Date()
        }
        const result = await companyCollections.insertOne(newcompany)
        res.status(201).send(result)
      } catch (err) {
        res.status(400).send({ error: true, message: err.message })
      }
    })

    // Refactored to match frontend CompaniesTable interaction payloads seamlessly
    app.patch(
      '/api/companies/:id',
      verifyToken,
      verifyAdmin,
      async (req, res) => {
        try {
          const id = req.params.id
          const updatedCompany = req.body
          const filter = { _id: new ObjectId(id) }
          const updatedDocument = {
            $set: {
              status: updatedCompany.status,
              updatedAt: new Date()
            }
          }
          const result = await companyCollections.updateOne(
            filter,
            updatedDocument
          )
          res.send(result)
        } catch (err) {
          res.status(400).send({
            error: true,
            message: 'Invalid ID formatting context passed.'
          })
        }
      }
    )

    // --- PLANS API VERTICAL ---
    app.get('/api/plans', async (req, res) => {
      try {
        const query = {}
        // Fallback checks allowing looking up elements using both MongoDB _id or your custom planId string
        if (req.query.planId) {
          query.planId = req.query.planId
        }

        const plan = await plansCollections.findOne(query)
        res.send(plan || {})
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    // --- SUBSCRIPTIONS API VERTICAL ---
    app.post('/api/subscriptions', async (req, res) => {
      try {
        const data = req.body
        const subsInfo = {
          ...data,
          createdAt: new Date()
        }

        // Insert record log entry
        const subscriptionResult = await subscriptionsCollection.insertOne(
          subsInfo
        )

        // Update target user tier space parameters matching their checkout selection choice
        const filter = { email: data.email }
        const updateDocument = {
          $set: {
            plan: data.planId // Upgrades their user profile status to e.g., "seeker-premium"
          }
        }

        await userCollections.updateOne(filter, updateDocument)

        // FIX 3: Sending back the creation metadata confirmation response explicitly
        res.status(201).send(subscriptionResult)
      } catch (err) {
        res.status(400).send({ error: true, message: err.message })
      }
    })

    // Ping Deployment Notification Validation check block
    await client.db('admin').command({ ping: 1 })
    console.log(
      'Pinged deployment. Successfully tied communication lines to MongoDB cluster.'
    )
  } catch (globalError) {
    console.error('Critical entry point connection crash:', globalError)
  }
}

run().catch(console.dir)

app.listen(port, () => {
  console.log(`HireLoop express network hub listening on port ${port}`)
})
