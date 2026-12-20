import { useState } from 'react'
import { supabase } from './supabase'
import Dashboard from './Dashboard'
import './App.css'

function App() {
  const [role, setRole] = useState('Student')
  const [admin, setAdmin] = useState(false)
  const [signup, setSignup] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [userName, setUserName] = useState('')
  const [userRole, setUserRole] = useState('')
  const [currentUser, setCurrentUser] = useState(null)

  const [page, setPage] = useState('Browse')
  const [items, setItems] = useState([])
  const [myReports, setMyReports] = useState([])
  const [myClaims, setMyClaims] = useState([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [location, setLocation] = useState('')
  const [phone, setPhone] = useState('')
  const [itemDate, setItemDate] = useState('')
  const [itemTime, setItemTime] = useState('')
  const [photo, setPhoto] = useState(null)
  const [selectedItem, setSelectedItem] = useState('')
  const [claimMessage, setClaimMessage] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSignup(e) {
    e.preventDefault()
    setMessage('Please wait...')

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
          role: role.toLowerCase()
        }
      }
    })

    if (error) {
      setMessage(error.message)
      return
    }

    setMessage('Signup successful! Verify your email and login.')
    setSignup(false)
  }

  async function handleLogin(e) {
    e.preventDefault()
    setMessage('Please wait...')

    const { data, error } =
      await supabase.auth.signInWithPassword({
        email,
        password
      })

    if (error) {
      setMessage(error.message)
      return
    }

    const { data: profile, error: profileError } =
      await supabase
        .from('profiles')
        .select('role, full_name')
        .eq('user_id', data.user.id)
        .single()

    if (profileError) {
      await supabase.auth.signOut()
      setMessage('Profile not found. Contact admin.')
      return
    }

    if (profile.role !== (admin ? 'admin' : role.toLowerCase())) {
      await supabase.auth.signOut()
      setMessage('You are not allowed to login with this role.')
      return
    }

    setMessage('')

    if (profile.role === 'admin') {
      setIsAdmin(true)
      return
    }

    setCurrentUser(data.user)
    setUserName(profile.full_name || email)
    setUserRole(profile.role)
    setIsLoggedIn(true)
    setPage('Browse')
    await loadItems(data.user.id)
  }

  async function loadItems(userId = currentUser?.id) {
    if (!userId) return

    const { data, error } = await supabase
      .from('items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      setMessage(error.message)
      return
    }

    const list = await Promise.all(
      (data || []).map(async item => {
        if (!item.item_url) return item

        if (item.item_url.startsWith('https://')) {
          return item
        }

        const { data: image } = await supabase.storage
          .from('item-images')
          .createSignedUrl(item.item_url, 3600)

        return { ...item, photo_url: image?.signedUrl }
      })
    )

    setItems(list)
  }

  async function loadMyReports() {
    if (!currentUser) return

    const { data, error } = await supabase
      .from('items')
      .select('*')
      .eq('user_id', currentUser.id)
      .order('created_at', { ascending: false })

    if (error) {
      setMessage(error.message)
      return
    }

    setMyReports(data || [])
  }

  async function loadMyClaims() {
    if (!currentUser) return

    const { data, error } = await supabase
      .from('claims')
      .select('*')
      .eq('claimant_id', currentUser.id)
      .order('created_at', { ascending: false })

    if (error) {
      setMessage(error.message)
      return
    }

    setMyClaims(data || [])
  }

  async function openPage(name) {
    setPage(name)
    setMessage('')
    setSelectedItem('')

    if (name === 'Browse') await loadItems()
    if (name === 'My Reports') await loadMyReports()
    if (name === 'My Claims') await loadMyClaims()
  }

  async function submitItem(e, type) {
    e.preventDefault()
    if (!currentUser || busy) return

    if (!photo) {
      setMessage('Please upload a photo.')
      return
    }

    setBusy(true)
    setMessage('Submitting...')

    let imagePath = null

    if (photo) {
      const extension = photo.name.split('.').pop().toLowerCase()
      const fileName =
        `${currentUser.id}/${crypto.randomUUID()}.${extension}`

      const { error: uploadError } = await supabase.storage
        .from('item-images')
        .upload(fileName, photo)

      if (uploadError) {
        setMessage(uploadError.message)
        setBusy(false)
        return
      }

      imagePath = fileName
    }

    const { error } = await supabase
      .from('items')
      .insert([{
        user_id: currentUser.id,
        title,
        description,
        category,
        item_type: type,
        location,
        phone_number: phone || null,
        item_date: itemDate || null,
        item_time: itemTime || null,
        item_url: imagePath,
        status: 'active'
      }])

    if (error) {
      setMessage(error.message)
      setBusy(false)
      return
    }

    setTitle('')
    setDescription('')
    setCategory('')
    setLocation('')
    setPhone('')
    setItemDate('')
    setItemTime('')
    setPhoto(null)
    setBusy(false)

    await loadItems()
    await loadMyReports()
    setPage('My Reports')
    setMessage(`${type} item submitted successfully!`)
  }

  async function submitClaim(e) {
    e.preventDefault()

    if (!selectedItem) {
      setMessage('Please select an item.')
      return
    }

    const { error } = await supabase
      .from('claims')
      .insert([{
        item_id: selectedItem,
        claimant_id: currentUser.id,
        message: claimMessage,
        status: 'pending'
      }])

    if (error) {
      setMessage(error.message)
      return
    }

    setClaimMessage('')
    setSelectedItem('')
    await loadMyClaims()
    setPage('My Claims')
    setMessage('Claim submitted successfully!')
  }

  async function submitReport(e) {
    e.preventDefault()

    const { error } = await supabase
      .from('reports')
      .insert([{
        item_id: selectedItem,
        reporter_id: currentUser.id,
        reason
      }])

    if (error) {
      setMessage(error.message)
      return
    }

    setMessage('Report submitted successfully!')
    setReason('')
    setSelectedItem('')
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    setIsAdmin(false)
    setIsLoggedIn(false)
    setCurrentUser(null)
    setUserName('')
    setUserRole('')
    setMessage('')
    setEmail('')
    setPassword('')
    setItems([])
    setMyReports([])
    setMyClaims([])
    setPage('Browse')
  }

  if (isAdmin) return <Dashboard />

  const menu = [
    'Browse',
    'Report Lost Item',
    'Report Found Item',
    'My Reports',
    'My Claims',
    'Report an Item'
  ]

  const categories = [
    'Mobile', 'Water Bottle', 'Wallet', 'ID Card',
    'Bag', 'Books', 'Notebook', 'Pen', 'Keys',
    'Watch', 'Earphones', 'Charger', 'Calculator',
    'Umbrella', 'Laptop', 'Other'
  ]

  const locations = [
    'College Block', 'Classroom', 'Office Room',
    'Library', 'Parking Area', 'Canteen',
    'Computer Lab', 'Seminar Hall', 'Auditorium',
    'Sports Ground', 'College Entrance', 'Other'
  ]

  const inputStyle = {
    width: '100%',
    padding: 12,
    marginBottom: 14,
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    boxSizing: 'border-box'
  }

  const panelStyle = {
    background: 'white',
    padding: 18,
    borderRadius: 12,
    marginBottom: 15,
    boxShadow: '0 2px 8px #00000010'
  }

  if (isLoggedIn) {
    return (
      <main className="portal">
        <h1>Campus Lost and Found</h1>
        <h2>Welcome, {userName}!</h2>
        <p>{userRole.toUpperCase()} Dashboard</p>

        <div className="student-menu">
          {menu.map(item => (
            <button
              key={item}
              className="login"
              onClick={() => openPage(item)}
            >
              {item}
            </button>
          ))}
        </div>

        <hr />

        {page === 'Browse' && (
          <section>
            <h2>My Lost & Found Items</h2>

            {items.length === 0 && <p>No items available.</p>}

            {items.map(item => (
              <div key={item.id} style={panelStyle}>
                {(item.photo_url || item.item_url?.startsWith('https://')) && (
                  <img
                    src={item.photo_url || item.item_url}
                    alt={item.title}
                    style={{
                      width: '100%',
                      maxWidth: 300,
                      borderRadius: 10
                    }}
                  />
                )}

                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <p>Category: {item.category}</p>
                <p>Type: {item.item_type}</p>
                <p>Location: {item.location}</p>
                <p>Date: {item.item_date || 'Not specified'}</p>
                <p>Time: {item.item_time || 'Not specified'}</p>
                <p>Phone: {item.phone_number || 'Not provided'}</p>
                <p>Status: {item.status}</p>
              </div>
            ))}
          </section>
        )}

        {(page === 'Report Lost Item' ||
          page === 'Report Found Item') && (
          <section style={panelStyle}>
            <h2>{page}</h2>

            <form onSubmit={e =>
              submitItem(
                e,
                page === 'Report Lost Item' ? 'Lost' : 'Found'
              )
            }>
              <label>Item Title</label>
              <input
                style={inputStyle}
                placeholder="Item title"
                value={title}
                onChange={e => setTitle(e.target.value)}
                required
              />

              <label>Description</label>
              <textarea
                style={inputStyle}
                placeholder="Description"
                value={description}
                onChange={e => setDescription(e.target.value)}
                required
              />

              <label>Category</label>
              <input
                style={inputStyle}
                list="category-options"
                placeholder="Select or type category"
                value={category}
                onChange={e => setCategory(e.target.value)}
                required
              />

              <datalist id="category-options">
                {categories.map(c => (
                  <option key={c} value={c} />
                ))}
              </datalist>

              <label>Location</label>
              <input
                style={inputStyle}
                list="location-options"
                placeholder="Select or type location"
                value={location}
                onChange={e => setLocation(e.target.value)}
                required
              />

              <datalist id="location-options">
                {locations.map(l => (
                  <option key={l} value={l} />
                ))}
              </datalist>

              <label>Date</label>
              <input
                type="date"
                style={inputStyle}
                value={itemDate}
                onChange={e => setItemDate(e.target.value)}
                required
              />

              <label>Time</label>
              <input
                type="time"
                style={inputStyle}
                value={itemTime}
                onChange={e => setItemTime(e.target.value)}
                required
              />

              <label>Phone Number (Optional)</label>
              <input
                type="tel"
                style={inputStyle}
                placeholder="Enter phone number"
                value={phone}
                onChange={e => setPhone(e.target.value)}
              />

              <label>Upload Photo (Required)</label>
              <input
                type="file"
                accept="image/*"
                style={inputStyle}
                onChange={e => setPhoto(e.target.files[0] || null)}
                required
              />

              <button className="login" type="submit" disabled={busy}>
                {busy ? 'Submitting...' : 'Submit Item'}
              </button>
            </form>
          </section>
        )}

        {page === 'My Reports' && (
          <section>
            <h2>My Reports</h2>

            {myReports.length === 0 && <p>No items reported yet.</p>}

            {myReports.map(item => (
              <div key={item.id} style={panelStyle}>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <p>Category: {item.category}</p>
                <p>Type: {item.item_type}</p>
                <p>Location: {item.location}</p>
                <p>Date: {item.item_date}</p>
                <p>Time: {item.item_time}</p>
                <p>Phone: {item.phone_number || 'Not provided'}</p>
                <p>Status: {item.status}</p>
              </div>
            ))}
          </section>
        )}

        {page === 'My Claims' && (
          <section>
            <h2>My Claims</h2>

            {myClaims.length === 0 && <p>No claims submitted yet.</p>}

            {myClaims.map(claim => (
              <div key={claim.id} style={panelStyle}>
                <p>Item ID: {claim.item_id}</p>
                <p>Message: {claim.message}</p>
                <p>Status: {claim.status}</p>
              </div>
            ))}
          </section>
        )}

        {page === 'Claim Item' && (
          <section style={panelStyle}>
            <h2>Claim Item</h2>
            <form onSubmit={submitClaim}>
              <textarea
                style={inputStyle}
                placeholder="Why are you claiming this item?"
                value={claimMessage}
                onChange={e => setClaimMessage(e.target.value)}
                required
              />
              <button className="login" type="submit">
                Submit Claim
              </button>
            </form>
          </section>
        )}

        {page === 'Report an Item' && (
          <section style={panelStyle}>
            <h2>Report an Item</h2>
            <form onSubmit={submitReport}>
              <select
                style={inputStyle}
                value={selectedItem}
                onChange={e => setSelectedItem(e.target.value)}
                required
              >
                <option value="">Select Item</option>
                {items.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>

              <textarea
                style={inputStyle}
                placeholder="Reason for reporting"
                value={reason}
                onChange={e => setReason(e.target.value)}
                required
              />

              <button className="login" type="submit">
                Submit Report
              </button>
            </form>
          </section>
        )}

        {message && <p>{message}</p>}

        <button className="login" onClick={handleLogout}>
          Logout
        </button>
      </main>
    )
  }

  return (
    <main className="portal">
      <div className="logo">LF</div>
      <h1>Campus Lost and Found</h1>
      <p className="subtitle">Campus Portal</p>

      <h2>{admin ? 'Admin Login' : signup ? 'Create Account' : 'Welcome Back'}</h2>

      {!admin && (
        <div className="roles">
          {['Student', 'Staff'].map(r => (
            <button
              type="button"
              key={r}
              className={role === r ? 'selected' : 'role'}
              onClick={() => setRole(r)}
            >
              {r}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={signup && !admin ? handleSignup : handleLogin}>
        {signup && !admin && (
          <>
            <label>Full Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter full name"
              required
            />
          </>
        )}

        <label>Email</label>
        <input
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
        />

        <label>Password</label>
        <input
          type="password"
          placeholder="Enter your password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
          minLength={6}
        />

        <button className="login" type="submit">
          {admin ? 'Admin Login' : signup ? 'Sign Up' : `${role} Login`}
        </button>
      </form>

      <p>{message}</p>

      {!admin && (
        <button
          className="switch"
          onClick={() => {
            setSignup(!signup)
            setMessage('')
          }}
        >
          {signup ? 'Already have an account? Login' : 'New user? Sign Up'}
        </button>
      )}

      <button
        type="button"
        className="switch"
        onClick={() => {
          setAdmin(!admin)
          setSignup(false)
          setMessage('')
        }}
      >
        {admin ? 'Back to Student / Staff' : 'Admin Login'}
      </button>
    </main>
  )
}

export default App