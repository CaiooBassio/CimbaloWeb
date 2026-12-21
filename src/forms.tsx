import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { backend, unwrap } from './data';
import type { GroupData, Member, Schedule, Song } from './data';
import { Calendar } from './calendar';
import { dateLabel, periods } from './dates';
import type { Period } from './dates';
import { pdfTypes, pickSongPdf, saveSongWithPdfs } from './pdfs';
import type { PdfChanges, PdfKind } from './pdfs';
import { Button, color, Field, Icon, IconButton, Message, styles, Title } from './ui';

type Save = (action: () => Promise<unknown>) => Promise<void>;

function useSubmit<T>(save: (action: () => Promise<T>) => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(action: () => Promise<T>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await save(action); }
    catch (failure) {
      const message = (failure as Error).message;
      setError(message.includes('schedule_songs_group_id_song_id_fkey')
        ? 'Esta música faz parte de uma escala. Remova-a da escala antes de excluí-la.' : message);
    } finally { setBusy(false); }
  }
  return { busy, error, submit };
}

export function Sheet({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  return <Modal animationType="slide" onRequestClose={close} presentationStyle="fullScreen">
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.content, styles.row, styles.between, { paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: color.line }]}>
          <View style={styles.fill}><Title>{title}</Title></View>
          <IconButton name="x" label="Fechar" onPress={close} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}

export function GroupForm({ join, save }: {
  join: boolean; save: (action: () => Promise<string>) => Promise<void>;
}) {
  const [group, setGroup] = useState('');
  const [name, setName] = useState('');
  const { busy, error, submit } = useSubmit(save);

  return <>
    <Field label={join ? 'Código de convite' : 'Nome do grupo'} value={group}
      onChangeText={value => setGroup(join ? value.replace(/[^0-9]/g, '').slice(0, 6) : value)}
      keyboardType={join ? 'number-pad' : 'default'}
      autoCapitalize={join ? 'none' : 'sentences'} autoCorrect={!join} maxLength={join ? undefined : 100} />
    <Field label="Seu nome" value={name} onChangeText={setName} maxLength={100} />
    {!!error && <Message error>{error}</Message>}
    <Button label={busy ? 'Aguarde…' : join ? 'Entrar no grupo' : 'Criar grupo'} disabled={busy} onPress={() => submit(async () => {
      if (!group.trim() || !name.trim()) throw new Error('Preencha todos os campos.');
      const memberName = name.trim();
      if (join) {
        if (!/^[0-9]{6}$/.test(group)) {
          throw new Error('Digite os seis dígitos do código de convite.');
        }
        const groupId = unwrap(await backend!.rpc('join_numeric_worship_group', { invite_code: group, member_name: memberName })) as string | null;
        if (!groupId) throw new Error('Código inválido ou expirado. Confira com a liderança.');
        return groupId;
      }
      return unwrap(await backend!.rpc('create_worship_group', { group_name: group.trim(), member_name: memberName })) as string;
    })} />
  </>;
}

export function ProfileForm({ groupId, member, save }: { groupId: string; member: Member; save: Save }) {
  const [name, setName] = useState(member.name);
  const { busy, error, submit } = useSubmit(save);
  return <>
    <Field label="Nome" value={name} onChangeText={setName} maxLength={100} />
    {!!error && <Message error>{error}</Message>}
    <Button label={busy ? 'Salvando…' : 'Salvar perfil'} disabled={busy} onPress={() => submit(async () => {
      if (!name.trim()) throw new Error('Informe seu nome.');
      unwrap(await backend!.from('group_members').update({ name: name.trim() })
        .eq('group_id', groupId).eq('user_id', member.user_id).select('user_id').single());
    })} />
  </>;
}

export function referenceLink(value?: string | null) {
  const text = value?.trim();
  if (!text) return undefined;
  const url = 'https://' + text.replace(/^https?:\/\//i, '');
  return /^https:\/\/((www\.|m\.)?youtube\.com|youtu\.be|open\.spotify\.com)\/[^\s]+$/i.test(url)
    ? url : undefined;
}

export function SongForm({ groupId, song, save }: { groupId: string; song?: Song; save: Save }) {
  const [title, setTitle] = useState(song?.title ?? '');
  const [artist, setArtist] = useState(song?.artist ?? '');
  const [key, setKey] = useState(song?.musical_key ?? '');
  const [pdfChanges, setPdfChanges] = useState<PdfChanges>({});
  const [picking, setPicking] = useState(false);
  const [fileError, setFileError] = useState('');
  const [reference, setReference] = useState(song?.reference_url ?? '');
  const { busy, error, submit } = useSubmit(save);

  async function pickPdf(kind: PdfKind) {
    if (picking || busy) return;
    setPicking(true);
    setFileError('');
    try {
      const file = await pickSongPdf();
      if (file) setPdfChanges(changes => ({ ...changes, [kind]: file }));
    } catch (failure) {
      setFileError((failure as Error).message);
    } finally {
      setPicking(false);
    }
  }

  return <>
    <Field label="Título" value={title} onChangeText={setTitle} maxLength={150} />
    <Field label="Cantor ou banda" value={artist} onChangeText={setArtist} maxLength={150} />
    <Field label="Tom" value={key} onChangeText={setKey} placeholder="G, Am, F#…" maxLength={16} />
    {pdfTypes.map(({ kind, column, label }) => {
      const selected = pdfChanges[kind];
      const hasPdf = selected === undefined ? !!song?.[column] : !!selected;
      return <View key={kind} style={styles.card}>
        <Text style={styles.label}>{label} em PDF</Text>
        <Message>{selected?.name ?? (hasPdf ? 'PDF anexado' : 'Nenhum PDF anexado')}</Message>
        <Button label={hasPdf ? 'Trocar PDF da ' + label.toLowerCase() : 'Anexar PDF da ' + label.toLowerCase()}
          icon="file-text" secondary tone="action" disabled={busy || picking} onPress={() => pickPdf(kind)} />
        {hasPdf && <Button label={'Remover PDF da ' + label.toLowerCase()} secondary tone="danger" icon="trash-2" disabled={busy || picking}
          onPress={() => setPdfChanges(changes => ({ ...changes, [kind]: null }))} />}
      </View>;
    })}
    <Field label="Referência do YouTube ou Spotify" value={reference} onChangeText={setReference}
      autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://…" />
    {!!error && <Message error>{error}</Message>}
    {!!fileError && <Message error>{fileError}</Message>}
    <Button label={busy ? 'Salvando…' : 'Salvar música'} disabled={busy || picking} onPress={() => submit(async () => {
      if (!title.trim() || !artist.trim() || !key.trim()) throw new Error('Preencha título, cantor ou banda e tom.');
      const url = referenceLink(reference);
      if (reference.trim() && !url) throw new Error('Use um link HTTPS do YouTube ou Spotify.');
      await saveSongWithPdfs(groupId, song, {
        title: title.trim(), artist: artist.trim(), musical_key: key.trim(), reference_url: url ?? '',
      }, pdfChanges);
    })} />
  </>;
}

function Option({ text, subtitle, active, onPress, radio = false, disabled = false }: {
  text: string; subtitle?: string; active: boolean; onPress: () => void; radio?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole={radio ? 'radio' : 'checkbox'}
    accessibilityState={{ checked: active, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.card, styles.row, { minHeight: 48, borderWidth: active ? 1 : 0 },
      active && { backgroundColor: color.sage }, pressed && styles.dim]}>
    <Icon name={radio ? (active ? 'check-circle' : 'circle') : (active ? 'check-square' : 'square')} />
    <View style={styles.fill}><Text style={styles.label}>{text}</Text>{subtitle && <Message>{subtitle}</Message>}</View>
  </Pressable>;
}

export function selectedSongs(schedule: Schedule) {
  return [...schedule.schedule_songs].sort((first, second) => first.position - second.position)
    .map(item => item.song_id);
}

function changeSelection(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter(entry => entry !== id) : [...ids, id];
}

function searchableText(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

const pageSize = 5;

function SchedulePicker({ label, options, selected, disabled, onSelect, limitResults = false, radio = false }:  {
  label: string; options: { id: string; name: string; detail?: string }[];
  selected?: string[]; disabled: boolean; onSelect: (id: string) => void; limitResults?: boolean; radio?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const search = searchableText(query);
  const matches = options.filter(option => searchableText(option.name + ' ' + (option.detail ?? '')).includes(search));

  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  const start = currentPage * pageSize;
  const visible = limitResults ? matches.slice(start, start + pageSize) : matches;

  return <View style={styles.card}>
    <Field label={label} value={query} onChangeText={value => { setQuery(value); setPage(0); }} editable={!disabled} />
    {!matches.length && <Message>Nenhuma opção encontrada.</Message>}
    {visible.map(option => selected
      ? <Option key={option.id} radio={radio} text={option.name} active={selected.includes(option.id)}
          disabled={disabled} onPress={() => onSelect(option.id)} />
      : <Pressable key={option.id} accessibilityRole="button" accessibilityLabel={'Adicionar ' + option.name}
          disabled={disabled} onPress={() => onSelect(option.id)}
          style={({ pressed }) => [styles.row, { minHeight: 48, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: color.line }, pressed && styles.dim]}>
          <View style={styles.fill}><Text style={styles.label}>{option.name}</Text>{option.detail && <Message>{option.detail}</Message>}</View>
          <Icon name="plus-circle" size={22} />
        </Pressable>)}
    {limitResults && matches.length > pageSize && <View style={[styles.row, styles.between]}>
      <Button label="Anterior" secondary tone="quiet" disabled={disabled || currentPage === 0} onPress={() => setPage(currentPage - 1)} />
      <Message>{start + 1}–{Math.min(start + pageSize, matches.length)} de {matches.length}</Message>
      <Button label="Próxima" secondary tone="quiet" disabled={disabled || currentPage === lastPage} onPress={() => setPage(currentPage + 1)} />
    </View>}
  </View>;
}

export function ScheduleForm({ groupId, data, schedule, initialDate, initialPeriod, save, onSaved }: {
  groupId: string; data: GroupData; schedule?: Schedule; initialDate: string; initialPeriod?: Period;
  save: Save; onSaved: (date: string) => void;
}) {
  const [title, setTitle] = useState(schedule?.title ?? '');
  const [date, setDate] = useState(schedule?.service_date ?? initialDate);
  const [time, setTime] = useState(schedule?.service_time?.slice(0, 5) ?? '');
  const [showDate, setShowDate] = useState(false);
  const [period, setPeriod] = useState(schedule?.service_period ?? initialPeriod);
  const [ministerId, setMinisterId] = useState(schedule?.minister_user_id ?? '');
  const [showMinisters, setShowMinisters] = useState(false);
  const [picker, setPicker] = useState<string>();
  function togglePicker(target: string) {
    setPicker(current => current === target ? undefined : target);
  }
  const [songs, setSongs] = useState(schedule ? selectedSongs(schedule) : []);
  const [members, setMembers] = useState(schedule?.schedule_members.map(item => item.user_id) ?? []);
  const [instrumentsByMember, setInstrumentsByMember] = useState<Record<string, string[]>>(() => Object.fromEntries(
    schedule?.schedule_members.map(item => [item.user_id, item.schedule_member_instruments.map(link => link.instrument_id)]) ?? [],
  ));
  const minister = data.members.find(member => member.user_id === ministerId);
  const { busy, error, submit } = useSubmit(async action => {
    await save(action);
    onSaved(date);
  });

  return <>
    <Field label="Nome da celebração" value={title} onChangeText={setTitle} placeholder="Culto de domingo" maxLength={150} />
    <Button label={'Data · ' + dateLabel(date)} icon="calendar" secondary disabled={busy}
      onPress={() => setShowDate(open => !open)} />
    {showDate && <Calendar value={date} onChange={value => { setDate(value); setShowDate(false); }} />}
    <Field label="Horário (opcional)" value={time} placeholder="19:30" editable={!busy}
      keyboardType="number-pad" onChangeText={value => {
        const digits = value.replace(/[^0-9]/g, '').slice(0, 4);
        setTime(digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits);
      }} />
    <View style={styles.field}>
      <Text style={styles.label}>Período</Text>
      <View style={[styles.row, { gap: 6 }]} accessibilityRole="radiogroup">
        {periods.map(({ value, label, icon }) => {
          const selected = value === period;
          return <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            disabled={busy} onPress={() => setPeriod(value)}
            style={[styles.button, styles.fill, { paddingHorizontal: 4, gap: 4 }, !selected && styles.secondary]}>
            <Icon name={icon} size={15} tint={selected ? color.white : color.green} />
            <Text style={[styles.buttonText, !selected && styles.secondaryText]}>{label}</Text>
          </Pressable>;
        })}
      </View>
    </View>
    <View style={styles.field}>
      <Text style={styles.label}>Ministrante</Text>
      <Button label={minister?.name ?? 'Selecionar ministrante'} icon="user" secondary disabled={busy}
        onPress={() => setShowMinisters(open => !open)} />
      {showMinisters && <SchedulePicker label="Pesquisar ministrante" limitResults radio
        options={data.members.map(member => ({ id: member.user_id, name: member.name }))}
        selected={ministerId ? [ministerId] : []} disabled={busy}
        onSelect={id => { setMinisterId(id); setShowMinisters(false); }} />}
    </View>
    <Text style={styles.section}>Repertório</Text>
    {!songs.length && <Message>Nenhuma música selecionada.</Message>}
    {songs.map((id, index) => {
      const song = data.songs.find(entry => entry.id === id);
      return song && <View key={index} style={[styles.card, styles.row]}>
        <View style={styles.fill}><Text style={styles.label}>{index + 1}. {song.title}</Text></View>
        {!busy && <IconButton name="x" label={'Retirar ' + song.title + ' da posição ' + (index + 1)}
          onPress={() => setSongs(ids => ids.filter((_, position) => position !== index))} />}
      </View>;
    })}
    <Button label="Adicionar música" icon="plus" secondary tone="action" disabled={busy}
      onPress={() => togglePicker('songs')} />
    {picker === 'songs' && <SchedulePicker key="songs" label="Pesquisar músicas" limitResults
      options={data.songs.map(song => ({ id: song.id, name: song.title, detail: song.artist }))}
      disabled={busy} onSelect={id => { setSongs(ids => [...ids, id]); setPicker(undefined); }} />}

    <Text style={styles.section}>Integrantes</Text>
    {data.members.filter(member => member.user_id === ministerId || members.includes(member.user_id)).map(member => {
      const isMinister = member.user_id === ministerId;
      const instrumentIds = instrumentsByMember[member.user_id] ?? [];
      const functions = data.instruments.filter(instrument => instrumentIds.includes(instrument.id))
        .map(instrument => instrument.name).join(', ');
      const expanded = picker === member.user_id;
      return <View key={member.user_id} style={styles.field}>
        <View style={[styles.card, styles.row]}>
          <Pressable style={styles.fill} accessibilityRole="button" accessibilityState={{ expanded, disabled: busy }}
            disabled={busy} onPress={() => togglePicker(member.user_id)}>
            <View style={[styles.row, styles.between]}>
              <Text style={[styles.label, styles.fill]}>{member.name}</Text>
              <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} />
            </View>
            <Message>{[isMinister ? 'Ministrante' : '', functions].filter(Boolean).join(' · ') ||
              'Selecionar instrumentos e funções'}</Message>
          </Pressable>
          {!isMinister && !busy && <IconButton name="x" label={'Retirar ' + member.name}
            onPress={() => {
              setMembers(ids => ids.filter(id => id !== member.user_id));
              if (expanded) setPicker(undefined);
            }} />}
        </View>
        {expanded && <SchedulePicker label="Pesquisar instrumentos e funções"
          options={data.instruments} selected={instrumentIds} disabled={busy}
          onSelect={id => setInstrumentsByMember(current => ({
            ...current,
            [member.user_id]: changeSelection(current[member.user_id] ?? [], id),
          }))} />}
      </View>;
    })}
    <Button label="Adicionar integrante" icon="user-plus" secondary tone="action" disabled={busy}
      onPress={() => togglePicker('members')} />
    {picker === 'members' && <SchedulePicker key="members" label="Pesquisar integrantes" limitResults
      options={data.members.filter(member => member.user_id !== ministerId && !members.includes(member.user_id))
        .map(member => ({ id: member.user_id, name: member.name }))}
      disabled={busy} onSelect={id => { setMembers(ids => [...ids, id]); setPicker(undefined); }} />}
    {!!error && <Message error>{error}</Message>}
    <Button label={busy ? 'Salvando…' : 'Salvar escala'} disabled={busy} onPress={() => submit(async () => {
      if (!title.trim()) throw new Error('Informe o nome da celebração.');
      if (time && !/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)) {
        throw new Error('Informe um horário válido no formato HH:MM.');
      }
      if (!period) throw new Error('Selecione manhã, tarde ou noite.');
      if (!minister) throw new Error('Selecione o integrante responsável pela escala.');
      const assignments = [...new Set([minister.user_id, ...members])].map(userId => ({
        user_id: userId,
        instrument_ids: instrumentsByMember[userId] ?? [],
      }));
      const result = await backend!.rpc('save_worship_schedule_with_time', {
        target_group: groupId, target_schedule: schedule?.id ?? null, event_title: title.trim(),
        event_date: date, event_time: time || null, event_period: period, event_minister: minister.user_id, song_ids: songs, assignments,
      });
      if (result.error?.code === 'PGRST202') {
        throw new Error('Aplique o script schedule-time.sql no Supabase para salvar o horário.');
      }
      unwrap(result);
    })} />
  </>;
}
