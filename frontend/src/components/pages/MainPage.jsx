import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Swal from 'sweetalert2'
import { apiRequest } from '../../lib/apiClient.js'
import { recommendationToDraft } from './RehearsalTime.js'
import { loadPlannerDraft, savePlannerDraft } from './PlannerDraft.js'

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
  // 현재 탭에 임시 저장된 입력을 첫 렌더링에서 한 번만 읽습니다.
  const [initialDraft] = useState(() => loadPlannerDraft(timeSlots))
  const nextId = useRef(Math.max(...initialDraft.members.map(member => member.id)) + 1)
  const [date, setDate] = useState(initialDraft.date)
  const [duration, setDuration] = useState(initialDraft.duration)
  const [members, setMembers] = useState(initialDraft.members)
  const [collapsedIds, setCollapsedIds] = useState([])
  // 마우스 드래그의 출발 위치와 원래 선택을 저장합니다. 렌더링에 영향 없는 값은 ref를 씁니다.
  const dragRef = useRef(null)
  const suppressClickRef = useRef(false)
  const storageWarningRef = useRef(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  // 추천 목록 중 현재 선택한 시간은 하나만 저장합니다.
  const [selectedSlot, setSelectedSlot] = useState(null)

  // 입력 조건이 바뀔 때만 저장합니다. 추천 결과 자체는 다시 계산하므로 오래된 결과가 남지 않습니다.
  useEffect(() => {
    const saved = savePlannerDraft({ date, duration, members })
    // 브라우저 저장이 차단되면 추천은 계속 사용하되 입력이 보존되지 않는다는 안내를 한 번 보여줍니다.
    if (!saved && !storageWarningRef.current) {
      storageWarningRef.current = true
      Swal.fire({ icon: 'warning', title: '임시 저장을 할 수 없어요.', text: '다른 페이지로 이동하면 입력이 초기화될 수 있어요.', confirmButtonText: '확인' })
    }
  }, [date, duration, members])

  useEffect(() => {
    function endDrag() {
      dragRef.current = null
    }
    // 마우스를 시간 선택 영역 밖에서 놓아도 다음 조작에 드래그 상태가 남지 않게 합니다.
    window.addEventListener('pointerup', endDrag)
    window.addEventListener('pointercancel', endDrag)
    window.addEventListener('blur', endDrag)
    return () => {
      window.removeEventListener('pointerup', endDrag)
      window.removeEventListener('pointercancel', endDrag)
      window.removeEventListener('blur', endDrag)
    }
  }, [])

  async function resetInputs() {
    const answer = await Swal.fire({
      icon: 'warning',
      title: '입력한 정보를 초기화할까요?',
      showCancelButton: true,
      confirmButtonText: '초기화',
      cancelButtonText: '취소',
    })
    if (!answer.isConfirmed) return
    setDate('')
    setDuration(2)
    setMembers([
      { id: 1, name: '', times: [], unavailable: false },
      { id: 2, name: '', times: [], unavailable: false },
    ])
    nextId.current = 3
    setCollapsedIds([])
    clearResult()
  }

  function toggleCollapse(id) {
    // 멤버를 접어도 이름, 응답 상태와 선택 시간은 그대로 유지합니다.
    setCollapsedIds(previous => previous.includes(id)
      ? previous.filter(item => item !== id)
      : [...previous, id])
  }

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
    setMembers(previous => [...previous, { id, name: '', times: [], unavailable: false }])
  }

  function toggleTime(id, time) {
    updateMember(id, member => {
      let times
      if (member.times.includes(time)) {
        times = member.times.filter(checked => checked !== time)
      } else {
        times = [...member.times, time]
      }
      return { ...member, times, unavailable: false }
    })
  }

  function toggleGroup(id, slots) {
    updateMember(id, member => {
      const allSelected = slots.every(time => member.times.includes(time))
      // 이 그룹의 시간만 먼저 분리하여 다른 시간대의 선택은 그대로 둡니다.
      const otherTimes = member.times.filter(time => !slots.includes(time))
      const times = allSelected ? otherTimes : [...otherTimes, ...slots]
      return { ...member, times, unavailable: false }
    })
  }

  function startDrag(event, member, time) {
    // 터치와 키보드는 기존 체크박스를 사용합니다. 마우스 왼쪽 버튼만 구간 드래그에 사용합니다.
    suppressClickRef.current = false
    if (event.pointerType !== 'mouse' || event.button !== 0 || member.unavailable) return
    dragRef.current = {
      id: member.id,
      start: time,
      originalTimes: [...member.times],
      selecting: !member.times.includes(time),
    }
  }

  function dragTo(event, member, time) {
    const drag = dragRef.current
    if (!drag || event.pointerType !== 'mouse' || !(event.buttons & 1) || drag.id !== member.id) return
    if (time === drag.start && !suppressClickRef.current) return
    // 시작과 끝 사이의 모든 30분 칸을 선택합니다. 반대 방향 드래그도 같은 방식입니다.
    const from = timeSlots.indexOf(drag.start)
    const to = timeSlots.indexOf(time)
    const range = timeSlots.slice(Math.min(from, to), Math.max(from, to) + 1)
    const times = drag.originalTimes.filter(item => !range.includes(item))
    if (drag.selecting) times.push(...range)
    suppressClickRef.current = true
    updateMember(member.id, current => ({ ...current, times, unavailable: false }))
  }

  function preventExtraClick(event) {
    // 드래그가 끝난 뒤 발생하는 마우스 클릭이 마지막 체크박스를 다시 토글하지 않게 합니다.
    if (suppressClickRef.current && event.detail > 0) {
      event.preventDefault()
      event.stopPropagation()
      suppressClickRef.current = false
    }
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

    // 응답 여부와 관계없이 동명이인은 구별할 수 없으므로 이름이 겹치는지 확인합니다.
    const normalizedNames = members.map(member => member.name.trim().toLowerCase())
    if (new Set(normalizedNames).size !== normalizedNames.length) {
      await Swal.fire({ icon: 'warning', title: '멤버 이름이 중복됐어요.', text: '이름을 서로 다르게 입력해 주세요.', confirmButtonText: '확인' })
      return
    }

    // 시간을 선택했거나 '가능한 시간 없음'으로 답한 멤버만 응답자로 처리합니다.
    // 미응답자를 참석 불가로 단정하지 않고 추천 결과에서 따로 보여줍니다.
    const responded = members.filter(member => member.times.length > 0 || member.unavailable)
    const pending = members.filter(member => member.times.length === 0 && !member.unavailable)
      .map(member => member.name.trim())
    if (responded.length === 0) {
      setResult({ recommendations: [], member_count: 0, pending, responded: [] })
      return
    }
    setLoading(true)

    const payload = {
      duration_slots: duration,
      members: responded.map(member => ({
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
      setResult({ ...data, pending, responded: responded.map(member => member.name.trim()) })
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
      <h1 className="text-3xl font-bold">합주 일정 플래너</h1>
      <p className="mt-2 text-slate-700">날짜를 정하고 멤버별로 가능한 시간을 체크하세요.</p>
      <p className="mt-2 text-sm text-slate-600">각 칸은 시작 시각부터 30분간입니다. 예: 09:00은 09:00~09:30 마우스로 구간을 드래그해 선택하거나 해제할 수 있어요.</p>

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

          {members.map((member, index) => {
            const collapsed = collapsedIds.includes(member.id)
            const status = member.times.length > 0 ? '가능 시간 응답' : member.unavailable ? '참석 불가 응답' : '미응답'
            return (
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
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className={`rounded px-2 py-1 text-sm font-medium ${member.times.length ? 'bg-green-100 text-green-800' : member.unavailable ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700'}`}>{status}</span>
                <span className="text-sm text-slate-600">선택한 시간: {member.times.length}칸 ({member.times.length * 30}분)</span>
                <button type="button" aria-expanded={!collapsed} aria-controls={`member-times-${member.id}`}
                  className="ml-auto rounded border px-2 py-1 text-sm" onClick={() => toggleCollapse(member.id)}>
                  {collapsed ? '시간 펼치기' : '시간 접기'}
                </button>
              </div>
              <label className="mb-3 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={member.unavailable}
                  onChange={event => {
                    const unavailable = event.target.checked
                    updateMember(member.id, current => ({ ...current, unavailable, times: [] }))
                  }} />
                가능한 시간 없음 (참석 불가)
              </label>
              <fieldset id={`member-times-${member.id}`} disabled={member.unavailable} hidden={collapsed}
                className="space-y-3 disabled:opacity-50">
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
                          <label key={time} className="cursor-pointer select-none"
                            onPointerDown={event => startDrag(event, member, time)}
                            onPointerEnter={event => dragTo(event, member, time)}
                            onClickCapture={preventExtraClick}>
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
              </fieldset>
            </fieldset>
            )
          })}

          <div className="flex gap-3">
            <button type="button" disabled={members.length >= 15} onClick={addMember} className="rounded border px-3 py-2 disabled:opacity-50">멤버 추가</button>
            <button type="button" className="rounded border px-3 py-2" onClick={resetInputs}>입력 초기화</button>
            <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
              {loading ? '추천 중…' : '합주 시간 추천'}
            </button>
          </div>
        </fieldset>
      </form>

      {result && (
        <section aria-live="polite" className="mt-6">
          <h2 className="text-xl font-semibold">추천 시간</h2>
          {result.pending.length > 0 && (
            <p className="mt-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              미응답 {result.pending.length}명: {result.pending.join(', ')}. 응답한 멤버 기준으로 추천합니다.
            </p>
          )}
          {result.member_count === 0 ? (
            <p role="status" className="mt-2 rounded border border-amber-300 bg-amber-50 p-3 text-amber-900">아직 시간에 응답한 멤버가 없어요.</p>
          ) : result.recommendations.length === 0 ? (
            <p role="alert" className="mt-2 rounded border border-red-300 bg-red-50 p-3 font-semibold text-red-800">응답한 멤버 중 선택한 합주 길이 동안 참석할 수 있는 사람이 없어요.</p>
          ) : !result.recommendations.some(slot => slot.attendees.length === result.member_count) && (
            <p role="alert" className="mt-2 rounded border border-red-300 bg-red-50 p-3 font-semibold text-red-800">응답한 멤버 전원이 가능한 시간은 없어요. 일부 참석 가능한 시간을 아래에 표시합니다.</p>
          )}
          {result.recommendations.length > 0 && (
            <p className="mt-2 text-sm text-slate-600">일정으로 만들 추천 시간을 하나 선택하세요.</p>
          )}
          <ul className="mt-2 space-y-2" aria-label="추천 시간 선택 목록">
            {result.recommendations.map(slot => {
              // 추천 시작 시각은 결과마다 고유합니다. 선택한 카드만 강조합니다.
              const isSelected = selectedSlot?.start === slot.start
              const absent = result.responded.filter(name => !slot.attendees.includes(name))
              return (
                <li key={slot.start}>
                  <button type="button" aria-pressed={isSelected}
                    onClick={() => setSelectedSlot(slot)}
                    className={`w-full rounded border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-blue-500 ${isSelected ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <strong>{formatSlot(slot.start, slot.end)}</strong>
                    {' · '}{slot.attendees.length === result.member_count
                      ? result.pending.length ? '응답자 전원 가능' : '전원 가능'
                      : slot.attendees.length + '/' + result.member_count + '명 가능 (응답자 기준)'}
                    {isSelected && <span className="ml-2 text-sm font-semibold text-blue-700">선택됨</span>}
                    <span className="block text-sm text-green-800">참석 가능: {slot.attendees.join(', ')}</span>
                    {absent.length > 0 && <span className="block text-sm text-red-800">이 시간 참석 불가: {absent.join(', ')}</span>}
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
