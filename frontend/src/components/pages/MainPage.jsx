import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Swal from 'sweetalert2'
import { apiRequest } from '../../lib/apiClient.js'
import { recommendationToDraft } from './RehearsalTime.js'

const timeSlots = [
  '00:00', '00:30', '01:00', '01:30', '02:00', '02:30',
  '03:00', '03:30', '04:00', '04:30', '05:00', '05:30',
  '06:00', '06:30', '07:00', '07:30', '08:00', '08:30',
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
  '18:00', '18:30', '19:00', '19:30', '20:00', '20:30',
  '21:00', '21:30', '22:00', '22:30', '23:00', '23:30',
]

// 각 묶음은 화면에서만 나누고, 실제로는 멤버별 선택 시간을 그대로 저장합니다.
const timeGroups = [
  { title: '새벽', slots: timeSlots.filter(time => time < '06:00') },
  { title: '오전', slots: timeSlots.filter(time => time >= '06:00' && time < '12:00') },
  { title: '오후', slots: timeSlots.filter(time => time >= '12:00' && time < '18:00') },
  { title: '저녁', slots: timeSlots.filter(time => time >= '18:00') },
]

function formatSlot(start, end) {
  const startTime = start.slice(11, 16)
  const endTime = end.slice(11, 16)
  // 마지막 칸이 자정을 넘으면 종료 시각을 그날의 00:00으로 오해하지 않게 표시합니다.
  const nextDay = start.slice(0, 10) !== end.slice(0, 10)
  return startTime + '-' + (nextDay ? '다음 날 ' : '') + endTime
}

export default function MainPage() {
  const navigate = useNavigate()
  const nextId = useRef(3)
  const [date, setDate] = useState('')
  const [duration, setDuration] = useState(2)
  const [members, setMembers] = useState([
    { id: 1, name: '', times: [] },
    { id: 2, name: '', times: [] },
  ])
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  // 추천 목록 중 현재 선택한 시간은 하나만 저장합니다.
  const [selectedSlot, setSelectedSlot] = useState(null)

  function createFromRecommendation() {
    if (!selectedSlot) return
    // 선택 객체는 API에서 받은 { start, end, attendees }입니다.
    // 작성 폼은 시각 대신 분 단위를 쓰므로 변환한 다음 React Router state로 넘깁니다.
    // 아직 저장하지 않습니다. 작성 페이지에서 이름을 입력하고 저장해야 DB에 기록됩니다.
    navigate('/rehearsals/new', { state: { draft: recommendationToDraft(selectedSlot) } })
  }

  function clearResult() {
    // 이름, 날짜, 합주 길이 또는 체크박스가 바뀌면 이전 추천은 더 이상 유효하지 않습니다.
    // 결과와 카드 선택을 동시에 초기화해야 오래된 시간으로 세션을 만들지 않습니다.
    setResult(null)
    setSelectedSlot(null)
  }

  function updateMember(id, change) {
    clearResult()
    setMembers(previous => previous.map(member => member.id === id ? change(member) : member))
  }

  function addMember() {
    clearResult()
    const id = nextId.current++
    setMembers(previous => [...previous, { id, name: '', times: [] }])
  }

  function toggleTime(id, time) {
    updateMember(id, member => {
      let times
      if (member.times.includes(time)) {
        times = member.times.filter(checked => checked !== time)
      } else {
        times = [...member.times, time]
      }
      return { ...member, times }
    })
  }

  function toggleGroup(id, slots) {
    updateMember(id, member => {
      const allSelected = slots.every(time => member.times.includes(time))
      // 이 그룹의 시간만 먼저 분리하여 다른 시간대의 선택은 그대로 둡니다.
      const otherTimes = member.times.filter(time => !slots.includes(time))
      const times = allSelected ? otherTimes : [...otherTimes, ...slots]
      return { ...member, times }
    })
  }

  async function recommend(event) {
    event.preventDefault()
    if (loading || Swal.isVisible()) return
    const form = event.currentTarget
    clearResult()

    // 브라우저 기본 필수 입력 안내 대신 SweetAlert2로 안내합니다.
    if (!date) {
      await Swal.fire({
        icon: 'warning',
        title: '합주 날짜를 선택해 주세요.',
        confirmButtonText: '확인',
        confirmButtonColor: '#2563eb',
        returnFocus: false,
      })
      form.elements.namedItem('date')?.focus()
      return
    }

    const emptyMemberIndex = members.findIndex(member => !member.name.trim())
    if (emptyMemberIndex !== -1) {
      await Swal.fire({
        icon: 'warning',
        title: '멤버 이름을 입력해 주세요.',
        text: `멤버 ${emptyMemberIndex + 1}의 이름이 비어 있어요.`,
        confirmButtonText: '확인',
        confirmButtonColor: '#2563eb',
        returnFocus: false,
      })
      form.elements.namedItem(`member-${members[emptyMemberIndex].id}`)?.focus()
      return
    }

    // 필수 입력이 모두 맞을 때만 서버에 추천을 요청합니다.
    setLoading(true)

    const payload = {
      duration_slots: duration,
      members: members.map(member => ({
        name: member.name.trim(),
        // 브라우저의 현재 시간대와 관계없이 사용자가 고른 칸을 KST로 보냅니다.
        available_slots: member.times.map(time => date + 'T' + time + ':00+09:00'),
      })),
    }

    try {
      const data = await apiRequest('/api/rehearsals/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      setResult(data)
    } catch (requestError) {
      const message = requestError instanceof TypeError || requestError.name === 'TimeoutError'
        ? 'FastAPI 연결을 확인해 주세요.'
        : requestError.message
      Swal.fire({
        icon: 'error',
        title: '합주 시간 추천 실패',
        text: message,
        confirmButtonText: '확인',
        confirmButtonColor: '#2563eb',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="text-3xl font-bold">합주 일정 조율기</h1>
      <p className="mt-2 text-slate-700">날짜를 정하고 멤버별로 가능한 시간을 체크하세요.</p>

      <Link to="/rehearsals/new" className="mt-4 inline-block rounded border px-3 py-2">공유할 합주 일정 만들기</Link>

      <form noValidate onSubmit={recommend} className="mt-6">
        <fieldset disabled={loading} className="space-y-4">
          <div className="flex flex-wrap gap-4">
            <label className="grid gap-1">합주 날짜
              <input required name="date" type="date" value={date} className="rounded border p-2"
                onChange={event => { setDate(event.target.value); clearResult() }} />
            </label>
            <label className="grid gap-1">합주 길이
              <select value={duration} className="rounded border p-2"
                onChange={event => { setDuration(Number(event.target.value)); clearResult() }}>
                <option value={1}>30분</option>
                <option value={2}>60분</option>
                <option value={3}>90분</option>
                <option value={4}>120분</option>
              </select>
            </label>
          </div>

          {members.map((member, index) => (
            <fieldset key={member.id} className="rounded-lg border border-slate-300 p-3">
              <legend className="px-1">멤버 {index + 1}</legend>
              <div className="mb-3 flex flex-wrap items-end gap-2">
                <label className="grid gap-1">이름
                  <input required name={`member-${member.id}`} maxLength={40} value={member.name} className="rounded border px-2 py-1"
                    onChange={event => updateMember(member.id, current => ({ ...current, name: event.target.value }))} />
                </label>
                {members.length > 1 && <button type="button" className="rounded border px-2 py-1"
                  onClick={() => { setMembers(previous => previous.filter(item => item.id !== member.id)); clearResult() }}>삭제</button>}
              </div>
              <p className="mb-3 text-sm text-slate-600">선택한 시간: {member.times.length}칸</p>
              <div className="space-y-3">
                {timeGroups.map(group => {
                  const allSelected = group.slots.every(time => member.times.includes(time))
                  return (
                    <fieldset key={group.title} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <legend className="px-1 text-sm font-semibold">{group.title}</legend>
                      <div className="mb-2 flex items-center justify-end">
                        <button type="button" className="rounded px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                          onClick={() => toggleGroup(member.id, group.slots)}
                          aria-label={`멤버 ${index + 1} ${group.title} ${allSelected ? '전체 해제' : '전체 선택'}`}>
                          {allSelected ? '전체 해제' : '전체 선택'}
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {group.slots.map(time => (
                          <label key={time} className="cursor-pointer">
                            {/* 실제 체크박스는 유지하고, 선택 여부에 따라 시간 버튼의 색만 바꿉니다. */}
                            <input type="checkbox" className="peer sr-only" checked={member.times.includes(time)}
                              onChange={() => toggleTime(member.id, time)} />
                            <span className="block rounded border border-slate-300 bg-white px-1 py-2 text-center text-sm text-slate-700 peer-checked:border-blue-700 peer-checked:bg-blue-700 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 peer-focus-visible:ring-offset-2">
                              {time}
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )
                })}
              </div>
            </fieldset>
          ))}

          <div className="flex gap-3">
            <button type="button" disabled={members.length >= 15} onClick={addMember} className="rounded border px-3 py-2 disabled:opacity-50">멤버 추가</button>
            <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
              {loading ? '추천 중…' : '합주 시간 추천'}
            </button>
          </div>
        </fieldset>
      </form>

      {result && (
        <section aria-live="polite" className="mt-6">
          <h2 className="text-xl font-semibold">추천 시간</h2>
          {result.recommendations.length === 0 && <p>선택한 길이를 끝까지 채울 수 있는 시간이 없어요.</p>}
          {result.recommendations.length > 0 && (
            <p className="mt-2 text-sm text-slate-600">일정으로 만들 추천 시간을 하나 선택하세요.</p>
          )}
          <ul className="mt-2 space-y-2" aria-label="추천 시간 선택 목록">
            {result.recommendations.map(slot => {
              // 추천 시작 시각은 결과마다 고유합니다. 선택한 카드만 강조합니다.
              const isSelected = selectedSlot?.start === slot.start
              return (
                <li key={slot.start}>
                  <button type="button" aria-pressed={isSelected}
                    onClick={() => setSelectedSlot(slot)}
                    className={`w-full rounded border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-blue-500 ${isSelected ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <strong>{formatSlot(slot.start, slot.end)}</strong>
                    {' · '}{slot.attendees.length === result.member_count ? '전원 가능' : slot.attendees.length + '/' + result.member_count + '명 가능'}
                    {isSelected && <span className="ml-2 text-sm font-semibold text-blue-700">선택됨</span>}
                    <span className="block text-sm text-slate-700">{slot.attendees.join(', ')}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          {result.recommendations.length > 0 && (
            <button type="button" onClick={createFromRecommendation} disabled={!selectedSlot}
              className="mt-4 rounded bg-blue-700 px-4 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50">
              선택한 시간으로 일정 만들기
            </button>
          )}
        </section>
      )}
    </main>
  )
}
