import { useEffect, useState } from 'react'
import { supabase } from './supabase'

function Dashboard() {
  const [items, setItems] = useState([])
  const [claims, setClaims] = useState([])
  const [reports, setReports] = useState([])
  const [page, setPage] = useState('Dashboard')

  async function loadData() {
    const [i, c, r] = await Promise.all([
      supabase.from('items').select('*').order('created_at', { ascending: false }),
      supabase.from('claims').select('*').order('created_at', { ascending: false }),
      supabase.from('reports').select('*').order('created_at', { ascending: false })
    ])

    if (i.error) console.error(i.error)
    if (c.error) console.error(c.error)
    if (r.error) console.error(r.error)

    setItems(i.data || [])
    setClaims(c.data || [])
    setReports(r.data || [])
  }

  async function updateClaim(id, newStatus) {
    const { error } = await supabase
      .from('claims')
      .update({ status: newStatus })
      .eq('id', id)

    if (error) {
      alert(error.message)
      return
    }

    alert(`Claim ${newStatus} successfully!`)
    loadData()
  }

  useEffect(() => {
    loadData()

    const channel = supabase
      .channel('admin-live-updates')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'items' },
        loadData
      )
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'claims' },
        loadData
      )
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'reports' },
        loadData
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const lost = items.filter(x => x.item_type?.toLowerCase() === 'lost')
  const found = items.filter(x => x.item_type?.toLowerCase() === 'found')

  const card = (name, count, color, target) => (
    <button key={name} onClick={() => setPage(target)}
      style={{
        background: 'white', border: 'none',
        borderLeft: `5px solid ${color}`,
        borderRadius: 14, padding: 22,
        textAlign: 'left', cursor: 'pointer',
        boxShadow: '0 3px 12px #00000010'
      }}>
      <p style={{ color: '#64748b', margin: 0 }}>{name}</p>
      <h1 style={{ fontSize: 32, margin: '12px 0', color }}>{count}</h1>
      <span style={{ color: '#64748b', fontSize: 12 }}>View details →</span>
    </button>
  )

  const nav = [
    'Dashboard', 'All Items', 'Lost Items',
    'Found Items', 'Claims', 'Reports', 'Notifications'
  ]

  return (
    <div style={{
      minHeight: '100vh', background: '#f1f5f9',
      fontFamily: 'Arial, sans-serif', color: '#172554'
    }}>
      <header style={{ background: '#172554', color: 'white', padding: 24 }}>
        <h1>Admin Dashboard</h1>
        <p>Campus Lost and Found Portal</p>
      </header>

      <div style={{
        display: 'flex', flexWrap: 'wrap',
        gap: 8, padding: 16, background: 'white'
      }}>
        {nav.map(n => (
          <button key={n} onClick={() => setPage(n)}
            style={{
              padding: '11px 16px', borderRadius: 8,
              border: 'none',
              background: page === n ? '#1d4ed8' : '#e2e8f0',
              color: page === n ? 'white' : '#334155',
              cursor: 'pointer', fontWeight: 'bold'
            }}>
            {n}
          </button>
        ))}
      </div>

      <main style={{ padding: 24 }}>
        {page === 'Dashboard' && (
          <>
            <h2>Overview</h2>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))',
              gap: 18
            }}>
              {card('Total Items', items.length, '#2563eb', 'All Items')}
              {card('Total Claims', claims.length, '#7c3aed', 'Claims')}
              {card('Total Reports', reports.length, '#ea580c', 'Reports')}
              {card('Notifications', items.length + claims.length + reports.length, '#0891b2', 'Notifications')}
            </div>

            <h2>Manage Items</h2>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))',
              gap: 18
            }}>
              {card('Lost Items', lost.length, '#dc2626', 'Lost Items')}
              {card('Found Items', found.length, '#16a34a', 'Found Items')}
            </div>
          </>
        )}

        {['All Items', 'Lost Items', 'Found Items'].includes(page) && (
          <>
            <h2>{page}</h2>
            {(page === 'Lost Items' ? lost :
              page === 'Found Items' ? found : items).map(item => (
              <div key={item.id} style={{
                background: 'white', padding: 18,
                borderRadius: 12, marginBottom: 15
              }}>
                {item.image_url && (
                  <img src={item.image_url} alt={item.title}
                    style={{ width: 150, maxHeight: 150, objectFit: 'cover' }} />
                )}
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <p>Category: {item.category}</p>
                <p>Type: {item.item_type}</p>
                <p>Location: {item.location}</p>
                <p>Status: {item.status}</p>
              </div>
            ))}
            {(page === 'Lost Items' ? lost :
              page === 'Found Items' ? found : items).length === 0 &&
              <p>No items uploaded yet.</p>}
          </>
        )}

        {page === 'Claims' && (
          <>
            <h2>All Claims</h2>
            {claims.map(c => (
              <div key={c.id} style={{
                background: 'white', padding: 18,
                marginBottom: 12, borderRadius: 12
              }}>
                <p>Item ID: {c.item_id}</p>
                <p>Claimant ID: {c.claimant_id}</p>
                <p>Message: {c.message}</p>
                <p>Status: {c.status}</p>
                <button onClick={() => updateClaim(c.id, 'approved')}>
                  Approve
                </button>
                <button onClick={() => updateClaim(c.id, 'rejected')}>
                  Reject
                </button>
              </div>
            ))}
            {claims.length === 0 && <p>No claims yet.</p>}
          </>
        )}

        {page === 'Reports' && (
          <>
            <h2>All Reports</h2>
            {reports.map(r => (
              <div key={r.id} style={{
                background: 'white', padding: 18,
                marginBottom: 12, borderRadius: 12
              }}>
                <p>Item ID: {r.item_id}</p>
                <p>Reporter ID: {r.reporter_id}</p>
                <p>Reason: {r.reason}</p>
              </div>
            ))}
            {reports.length === 0 && <p>No reports yet.</p>}
          </>
        )}

        {page === 'Notifications' && (
          <>
            <h2>Notifications</h2>
            <p>Item uploads: {items.length}</p>
            <p>Claims: {claims.length}</p>
            <p>Reports: {reports.length}</p>
          </>
        )}
      </main>
    </div>
  )
}

export default Dashboard