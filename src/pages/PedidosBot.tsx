import { useEffect, useState, useRef } from 'react'
import { createClient } from '@supabase/supabase-js'
import { MessageSquare, Printer, Clock, CheckCircle, ChefHat, Bike, XCircle, RefreshCw, Send, Bell } from 'lucide-react'

const supabase = createClient(
  'https://vbiqdupvbjqfelfuwkoc.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZiaXFkdXB2YmpxZmVsZnV3a29jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIxNDM4NzgsImV4cCI6MjA4NzcxOTg3OH0.UT_bgnVZuU83QVWGtfgqOt6S9Zp46HhkK8-AVuE2GVg'
)

const WHATSAPP_TOKEN = 'EAAuhJL2hSGcBRhTXPcZASZCzGp90ieskpdvQpZBSaaRyE7RFe9R7FDxiRZBi1wbdjtcGwjx1L0hmkeAtVfS9hHMplRTPldVbhoLAevdKEjfDz7i7V5RdfSThAIxN4DOGyZCiazENO0Pnstf1AoDgNVBy9ZCHIbYLPvW1cZC1EFEn5PnR76C54zPcN57tuzl0gZDZD'
const PHONE_NUMBER_ID = '1138917629305752'

type EstadoPedido = 'nuevo' | 'confirmado' | 'en_preparacion' | 'listo' | 'entregado' | 'cancelado'

interface Pedido {
  id: string
  telefono: string
  nombre_cliente: string
  items: { descripcion: string }[]
  total: number
  tipo_entrega: string
  direccion: string
  estado: EstadoPedido
  notas: string
  created_at: string
}

interface Mensaje {
  id: string
  telefono: string
  nombre_cliente: string
  rol: 'user' | 'assistant'
  mensaje: string
  created_at: string
}

const ESTADOS: { key: EstadoPedido; label: string; color: string; icon: any }[] = [
  { key: 'nuevo',          label: 'Nuevo',         color: '#f59e0b', icon: Bell },
  { key: 'confirmado',     label: 'Confirmado',    color: '#3b82f6', icon: CheckCircle },
  { key: 'en_preparacion', label: 'En cocina',     color: '#8b5cf6', icon: ChefHat },
  { key: 'listo',          label: 'Listo',         color: '#10b981', icon: Bike },
  { key: 'entregado',      label: 'Entregado',     color: '#6b7280', icon: CheckCircle },
  { key: 'cancelado',      label: 'Cancelado',     color: '#ef4444', icon: XCircle },
]

function formatHora(iso: string) {
  return new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
}

function formatTel(tel: string) {
  return '+' + tel
}

// Impresión para Star TSP100 80mm via ventana del navegador
function imprimirTicket(pedido: Pedido) {
  const items = pedido.items.map(i => i.descripcion).join('\n')
  const hora = new Date(pedido.created_at).toLocaleString('es-PE')
  
  const contenido = `
    <html>
    <head>
      <style>
        @page { margin: 0; size: 80mm auto; }
        body { 
          font-family: 'Courier New', monospace; 
          font-size: 12px; 
          width: 72mm; 
          margin: 4mm;
          color: #000;
        }
        .centro { text-align: center; }
        .linea { border-top: 1px dashed #000; margin: 6px 0; }
        .negrita { font-weight: bold; }
        .grande { font-size: 16px; font-weight: bold; }
        .pequeño { font-size: 10px; }
        .derecha { text-align: right; }
        .fila { display: flex; justify-content: space-between; }
      </style>
    </head>
    <body>
      <div class="centro">
        <div class="grande">PIZZA ESTEFANO</div>
        <div class="pequeño">Av. Pacifico 107, La Perla - Callao</div>
        <div class="pequeño">Tel: 939 688 141</div>
      </div>
      <div class="linea"></div>
      <div class="negrita">PEDIDO WhatsApp</div>
      <div class="pequeño">${hora}</div>
      <div class="linea"></div>
      <div class="negrita">Cliente: ${pedido.nombre_cliente || 'Sin nombre'}</div>
      <div>Tel: ${formatTel(pedido.telefono)}</div>
      <div>Entrega: ${pedido.tipo_entrega === 'delivery' ? 'DELIVERY' : 'RECOJO EN TIENDA'}</div>
      ${pedido.direccion ? '<div>Dir: ' + pedido.direccion + '</div>' : ''}
      <div class="linea"></div>
      <div class="negrita">DETALLE DEL PEDIDO:</div>
      <div style="white-space: pre-wrap">${items}</div>
      <div class="linea"></div>
      ${pedido.total ? '<div class="fila"><span class="negrita">TOTAL:</span><span class="negrita">S/' + pedido.total.toFixed(2) + '</span></div>' : ''}
      ${pedido.notas ? '<div class="pequeño">Notas: ' + pedido.notas + '</div>' : ''}
      <div class="linea"></div>
      <div class="centro pequeño">*** Gracias por su pedido ***</div>
      <br/><br/><br/>
    </body>
    </html>
  `
  
  const ventana = window.open('', '_blank', 'width=400,height=600')
  if (ventana) {
    ventana.document.write(contenido)
    ventana.document.close()
    ventana.focus()
    setTimeout(() => {
      ventana.print()
      ventana.close()
    }, 500)
  }
}

export default function PedidosBot() {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [pedidoSeleccionado, setPedidoSeleccionado] = useState<Pedido | null>(null)
  const [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [mensajeTexto, setMensajeTexto] = useState('')
  const [tab, setTab] = useState<'pedidos' | 'conversaciones'>('pedidos')
  const [enviando, setEnviando] = useState(false)
  const [notifPermiso, setNotifPermiso] = useState(false)
  const mensajesRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    // Solicitar permiso de notificaciones
    if ('Notification' in window) {
      Notification.requestPermission().then(p => setNotifPermiso(p === 'granted'))
    }
    cargarPedidos()
    cargarMensajes()

    // Realtime pedidos
    const chanPedidos = supabase
      .channel('pedidos-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'whatsapp_pedidos' }, (payload) => {
        const nuevo = payload.new as Pedido
        setPedidos(prev => [nuevo, ...prev])
        notificar('Nuevo pedido', nuevo.nombre_cliente + ' - ' + (nuevo.tipo_entrega || 'pickup'))
        imprimirTicket(nuevo)
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'whatsapp_pedidos' }, (payload) => {
        setPedidos(prev => prev.map(p => p.id === payload.new.id ? payload.new as Pedido : p))
        if (pedidoSeleccionado?.id === payload.new.id) {
          setPedidoSeleccionado(payload.new as Pedido)
        }
      })
      .subscribe()

    // Realtime mensajes
    const chanMensajes = supabase
      .channel('mensajes-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'whatsapp_conversaciones' }, (payload) => {
        const nuevo = payload.new as Mensaje
        setMensajes(prev => [...prev, nuevo])
        if (nuevo.rol === 'user') {
          notificar('Mensaje de ' + (nuevo.nombre_cliente || nuevo.telefono), nuevo.mensaje)
        }
        setTimeout(() => {
          mensajesRef.current?.scrollTo({ top: mensajesRef.current.scrollHeight, behavior: 'smooth' })
        }, 100)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(chanPedidos)
      supabase.removeChannel(chanMensajes)
    }
  }, [])

  function notificar(titulo: string, cuerpo: string) {
    if (notifPermiso) {
      new Notification(titulo, { body: cuerpo, icon: '/logo.png' })
    }
  }

  async function cargarPedidos() {
    const { data } = await supabase
      .from('whatsapp_pedidos')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)
    if (data) setPedidos(data)
  }

  async function cargarMensajes(telefono?: string) {
    let query = supabase
      .from('whatsapp_conversaciones')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(100)
    if (telefono) query = query.eq('telefono', telefono)
    const { data } = await query
    if (data) {
      setMensajes(data)
      setTimeout(() => {
        mensajesRef.current?.scrollTo({ top: mensajesRef.current.scrollHeight, behavior: 'smooth' })
      }, 100)
    }
  }

  async function cambiarEstado(pedido: Pedido, estado: EstadoPedido) {
    await supabase.from('whatsapp_pedidos').update({ estado, updated_at: new Date().toISOString() }).eq('id', pedido.id)
  }

  async function enviarMensajeManual() {
    if (!pedidoSeleccionado || !mensajeTexto.trim()) return
    setEnviando(true)
    try {
      await fetch('https://graph.facebook.com/v21.0/' + PHONE_NUMBER_ID + '/messages', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + WHATSAPP_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: pedidoSeleccionado.telefono,
          type: 'text',
          text: { body: mensajeTexto }
        })
      })
      await supabase.from('whatsapp_conversaciones').insert({
        telefono: pedidoSeleccionado.telefono,
        rol: 'assistant',
        mensaje: mensajeTexto,
        nombre_cliente: 'Pizza Estefano (manual)'
      })
      setMensajeTexto('')
    } finally {
      setEnviando(false)
    }
  }

  function seleccionarPedido(pedido: Pedido) {
    setPedidoSeleccionado(pedido)
    cargarMensajes(pedido.telefono)
    setTab('conversaciones')
  }

  const pedidosActivos = pedidos.filter(p => !['entregado', 'cancelado'].includes(p.estado))
  const pedidosHistorial = pedidos.filter(p => ['entregado', 'cancelado'].includes(p.estado))

  return (
    <div style={{ display: 'flex', height: 'calc(100dvh - 56px)', overflow: 'hidden', background: '#f8f8f8' }}>
      
      {/* Panel izquierdo — Lista de pedidos */}
      <div style={{ width: '340px', flexShrink: 0, borderRight: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', background: '#fff' }}>
        
        {/* Header */}
        <div style={{ padding: '16px', borderBottom: '1px solid #e5e7eb', background: '#b91c1c' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h2 style={{ margin: 0, color: '#fff', fontSize: '16px', fontWeight: 700 }}>Panel de Pedidos</h2>
              <p style={{ margin: 0, color: '#fecaca', fontSize: '11px' }}>WhatsApp Bot en vivo</p>
            </div>
            <button onClick={cargarPedidos} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '8px', padding: '8px', cursor: 'pointer', color: '#fff' }}>
              <RefreshCw size={16} />
            </button>
          </div>
          {/* Contadores */}
          <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
            {['nuevo', 'en_preparacion', 'listo'].map(estado => {
              const count = pedidos.filter(p => p.estado === estado).length
              const e = ESTADOS.find(e => e.key === estado)!
              return (
                <div key={estado} style={{ flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                  <div style={{ color: e.color, fontWeight: 700, fontSize: '20px' }}>{count}</div>
                  <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '10px' }}>{e.label}</div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb' }}>
          {[{ key: 'pedidos', label: 'Activos (' + pedidosActivos.length + ')' }, { key: 'historial', label: 'Historial' }].map(t => (
            <button key={t.key} onClick={() => setTab(t.key as any)}
              style={{ flex: 1, padding: '10px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: tab === t.key ? 700 : 400, borderBottom: tab === t.key ? '2px solid #b91c1c' : '2px solid transparent', color: tab === t.key ? '#b91c1c' : '#6b7280' }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Lista */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {(tab === 'historial' ? pedidosHistorial : pedidosActivos).map(pedido => {
            const estado = ESTADOS.find(e => e.key === pedido.estado)!
            const isSelected = pedidoSeleccionado?.id === pedido.id
            return (
              <div key={pedido.id} onClick={() => seleccionarPedido(pedido)}
                style={{ padding: '14px 16px', borderBottom: '1px solid #f3f4f6', cursor: 'pointer', background: isSelected ? '#fef2f2' : '#fff', borderLeft: isSelected ? '3px solid #b91c1c' : '3px solid transparent', transition: 'all 0.15s' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', color: '#1a1a1a' }}>{pedido.nombre_cliente || 'Cliente'}</span>
                  <span style={{ fontSize: '11px', color: '#9ca3af' }}>{formatHora(pedido.created_at)}</span>
                </div>
                <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {pedido.items?.[0]?.descripcion || 'Sin detalle'}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: estado.color + '20', color: estado.color, fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '20px' }}>
                    <estado.icon size={11} />
                    {estado.label}
                  </span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button onClick={e => { e.stopPropagation(); imprimirTicket(pedido) }}
                      style={{ background: '#f3f4f6', border: 'none', borderRadius: '6px', padding: '5px', cursor: 'pointer', color: '#374151' }}>
                      <Printer size={13} />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
          {(tab === 'pedidos' ? pedidosActivos : pedidosHistorial).length === 0 && (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: '#9ca3af' }}>
              <MessageSquare size={32} style={{ opacity: 0.3, marginBottom: '8px' }} />
              <p style={{ margin: 0, fontSize: '13px' }}>No hay pedidos {tab === 'pedidos' ? 'activos' : 'en el historial'}</p>
            </div>
          )}
        </div>
      </div>

      {/* Panel derecho — Detalle y conversación */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {pedidoSeleccionado ? (
          <>
            {/* Header del pedido seleccionado */}
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e5e7eb', background: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>{pedidoSeleccionado.nombre_cliente || 'Cliente'}</h3>
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#6b7280' }}>{formatTel(pedidoSeleccionado.telefono)} · {pedidoSeleccionado.tipo_entrega === 'delivery' ? '🛵 Delivery' : '🏠 Recojo'}</p>
                {pedidoSeleccionado.direccion && <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#6b7280' }}>📍 {pedidoSeleccionado.direccion}</p>}
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button onClick={() => imprimirTicket(pedidoSeleccionado)}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#1a1a1a', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 14px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
                  <Printer size={14} /> Imprimir
                </button>
              </div>
            </div>

            {/* Cambiar estado */}
            <div style={{ padding: '12px 20px', borderBottom: '1px solid #e5e7eb', background: '#fafafa', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', color: '#6b7280', alignSelf: 'center', marginRight: '4px' }}>Estado:</span>
              {ESTADOS.map(e => (
                <button key={e.key} onClick={() => cambiarEstado(pedidoSeleccionado, e.key)}
                  style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '20px', border: '1.5px solid ' + e.color, background: pedidoSeleccionado.estado === e.key ? e.color : 'transparent', color: pedidoSeleccionado.estado === e.key ? '#fff' : e.color, cursor: 'pointer', fontSize: '12px', fontWeight: 600, transition: 'all 0.15s' }}>
                  <e.icon size={12} />
                  {e.label}
                </button>
              ))}
            </div>

            {/* Tabs conversacion/detalle */}
            <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb', background: '#fff' }}>
              {[{ key: 'conversaciones', label: 'Conversación' }, { key: 'pedidos', label: 'Detalle pedido' }].map(t => (
                <button key={t.key} onClick={() => setTab(t.key as any)}
                  style={{ padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: tab === t.key ? 700 : 400, borderBottom: tab === t.key ? '2px solid #b91c1c' : '2px solid transparent', color: tab === t.key ? '#b91c1c' : '#6b7280' }}>
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'conversaciones' ? (
              <>
                {/* Mensajes */}
                <div ref={mensajesRef} style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px', background: '#f0f0f0' }}>
                  {mensajes.filter(m => m.telefono === pedidoSeleccionado.telefono).map(msg => (
                    <div key={msg.id} style={{ display: 'flex', justifyContent: msg.rol === 'user' ? 'flex-start' : 'flex-end' }}>
                      <div style={{ maxWidth: '75%', background: msg.rol === 'user' ? '#fff' : '#dcf8c6', padding: '10px 14px', borderRadius: msg.rol === 'user' ? '0 12px 12px 12px' : '12px 0 12px 12px', fontSize: '13px', color: '#1a1a1a', boxShadow: '0 1px 2px rgba(0,0,0,0.1)' }}>
                        <div style={{ whiteSpace: 'pre-wrap' }}>{msg.mensaje}</div>
                        <div style={{ fontSize: '10px', color: '#9ca3af', marginTop: '4px', textAlign: 'right' }}>{formatHora(msg.created_at)}</div>
                      </div>
                    </div>
                  ))}
                  {mensajes.filter(m => m.telefono === pedidoSeleccionado.telefono).length === 0 && (
                    <div style={{ textAlign: 'center', color: '#9ca3af', marginTop: '40px' }}>
                      <p style={{ fontSize: '13px' }}>No hay mensajes registrados</p>
                    </div>
                  )}
                </div>

                {/* Input para intervenir */}
                <div style={{ padding: '12px 16px', borderTop: '1px solid #e5e7eb', background: '#fff', display: 'flex', gap: '10px', alignItems: 'flex-end' }}>
                  <div style={{ flex: 1, background: '#f3f4f6', borderRadius: '24px', padding: '10px 16px' }}>
                    <textarea value={mensajeTexto} onChange={e => setMensajeTexto(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviarMensajeManual() }}}
                      placeholder="Escribir mensaje manual... (Enter para enviar)"
                      style={{ width: '100%', background: 'none', border: 'none', outline: 'none', resize: 'none', fontSize: '13px', fontFamily: 'inherit', color: '#1a1a1a', maxHeight: '80px' }}
                      rows={1} />
                  </div>
                  <button onClick={enviarMensajeManual} disabled={enviando || !mensajeTexto.trim()}
                    style={{ background: '#b91c1c', border: 'none', borderRadius: '50%', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0, opacity: (!mensajeTexto.trim() || enviando) ? 0.5 : 1 }}>
                    <Send size={16} color="#fff" />
                  </button>
                </div>
              </>
            ) : (
              /* Detalle del pedido */
              <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
                <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e5e7eb' }}>
                  <h4 style={{ margin: '0 0 16px', fontSize: '15px', fontWeight: 700, color: '#1a1a1a' }}>Detalle del pedido</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ padding: '12px', background: '#f9fafb', borderRadius: '8px' }}>
                      <p style={{ margin: 0, fontSize: '11px', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Items</p>
                      <p style={{ margin: '4px 0 0', fontSize: '14px', whiteSpace: 'pre-wrap' }}>{pedidoSeleccionado.items?.map(i => i.descripcion).join('\n') || 'Sin detalle'}</p>
                    </div>
                    {pedidoSeleccionado.total && (
                      <div style={{ padding: '12px', background: '#f9fafb', borderRadius: '8px' }}>
                        <p style={{ margin: 0, fontSize: '11px', color: '#9ca3af', textTransform: 'uppercase' }}>Total</p>
                        <p style={{ margin: '4px 0 0', fontSize: '20px', fontWeight: 700, color: '#b91c1c' }}>S/{pedidoSeleccionado.total?.toFixed(2)}</p>
                      </div>
                    )}
                    <div style={{ padding: '12px', background: '#f9fafb', borderRadius: '8px' }}>
                      <p style={{ margin: 0, fontSize: '11px', color: '#9ca3af', textTransform: 'uppercase' }}>Tipo de entrega</p>
                      <p style={{ margin: '4px 0 0', fontSize: '14px', fontWeight: 600 }}>{pedidoSeleccionado.tipo_entrega === 'delivery' ? '🛵 Delivery' : '🏠 Recojo en tienda'}</p>
                    </div>
                    {pedidoSeleccionado.direccion && (
                      <div style={{ padding: '12px', background: '#f9fafb', borderRadius: '8px' }}>
                        <p style={{ margin: 0, fontSize: '11px', color: '#9ca3af', textTransform: 'uppercase' }}>Dirección</p>
                        <p style={{ margin: '4px 0 0', fontSize: '14px' }}>{pedidoSeleccionado.direccion}</p>
                      </div>
                    )}
                    <div style={{ padding: '12px', background: '#f9fafb', borderRadius: '8px' }}>
                      <p style={{ margin: 0, fontSize: '11px', color: '#9ca3af', textTransform: 'uppercase' }}>Hora del pedido</p>
                      <p style={{ margin: '4px 0 0', fontSize: '14px' }}>{new Date(pedidoSeleccionado.created_at).toLocaleString('es-PE')}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', gap: '12px' }}>
            <MessageSquare size={48} style={{ opacity: 0.2 }} />
            <p style={{ margin: 0, fontSize: '14px' }}>Selecciona un pedido para ver el detalle</p>
            <p style={{ margin: 0, fontSize: '12px', color: '#d1d5db' }}>Los pedidos nuevos aparecen automáticamente</p>
          </div>
        )}
      </div>
    </div>
  )
}