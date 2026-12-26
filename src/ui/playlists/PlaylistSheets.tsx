import { FlashList } from '@shopify/flash-list';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { PlaylistSummary } from '../../domain/ports/PlaylistStore';
import {
  cleanPlaylistName,
  limitName,
  MESSAGE_SAVE_FAILED,
  NAME_EMPTY,
  plural,
} from '../../domain/services/playlists';
import {
  displayArtist,
  displayTitle,
  sortSongsByTitle,
} from '../../domain/services/songs';
import { foldSearch } from '../../domain/services/search';
import { foldTrackKey } from '../../domain/paths';
import { Cover } from '../songs/Cover';
import { MIN_TOUCH, useTheme } from '../theme';
import { PlaylistCover } from './PlaylistCover';
import { usePlaylistActions } from './playlistActions';
import { Sheet } from './Sheet';

function useActions() {
  const actions = usePlaylistActions();
  if (!actions) {
    throw new Error('Playlist sheets need a PlaylistProvider');
  }
  return actions;
}

/** Add to playlist: New playlist, then each playlist with its count (E05-REQ-08 to 11). */
export function AddToPlaylistSheet({
  songs,
  onClose,
  onNew,
}: {
  songs: LibrarySong[];
  onClose: () => void;
  onNew: () => void;
}) {
  const theme = useTheme();
  const { service, notify, extensions } = useActions();
  const offered = useMemo(() => songs.filter(s => s.available), [songs]);
  const single = offered.length === 1 ? offered[0] : null;
  const [lists, setLists] = useState<PlaylistSummary[] | null>(null);
  const [held, setHeld] = useState<Set<number>>(new Set());
  useEffect(() => {
    let live = true;
    (async () => {
      const all = await service.list();
      const ids = single ? await service.holding(single.trackId) : [];
      if (live) {
        setLists(all);
        setHeld(new Set(ids));
      }
    })();
    return () => {
      live = false;
    };
  }, [service, single]);

  const pick = async (list: PlaylistSummary) => {
    try {
      const outcome = await service.addToPlaylist(list.id, offered);
      onClose();
      notify(outcome.message);
    } catch {
      // Keep the sheet open so the listener can try again.
      notify(MESSAGE_SAVE_FAILED);
    }
  };
  const favourites = extensions?.favourites;
  const favouritesHeld = !!single && !!favourites?.holds(single);
  const subtitle = single
    ? `\u201C${displayTitle(single)}\u201D`
    : plural(offered.length, 'song');

  return (
    <Sheet testID="add-to-playlist-sheet" onDismiss={onClose}>
      <View style={styles.head}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: theme.ink }]}
        >
          Add to playlist
        </Text>
        <Text style={[styles.sub, { color: theme.inkSecondary }]}>
          {subtitle}
        </Text>
      </View>
      <ScrollView style={styles.list}>
        <Pressable
          testID="sheet-new-playlist"
          accessibilityRole="button"
          accessibilityLabel="New playlist"
          onPress={onNew}
          style={[styles.row, { borderBottomColor: theme.hairline }]}
        >
          <View style={[styles.plus, { backgroundColor: theme.card }]}>
            <Text style={[styles.plusGlyph, { color: theme.primary }]}>+</Text>
          </View>
          <Text style={[styles.rowTitle, { color: theme.primary }]}>
            New playlist
          </Text>
        </Pressable>
        {favourites ? (
          <Pressable
            testID="sheet-favourites"
            accessibilityRole="button"
            accessibilityLabel={`Favourites, ${plural(
              favourites.count,
              'song',
            )}${favouritesHeld ? ', added' : ''}`}
            onPress={async () => {
              try {
                const text = await favourites.add(offered);
                onClose();
                notify(text);
              } catch {
                notify(MESSAGE_SAVE_FAILED);
              }
            }}
            style={[styles.row, { borderBottomColor: theme.hairline }]}
          >
            <View style={[styles.plus, { backgroundColor: theme.critical }]}>
              <Text style={styles.heart}>{'\u2665'}</Text>
            </View>
            <View style={styles.text}>
              <Text style={[styles.rowTitle, { color: theme.ink }]}>
                Favourites
              </Text>
              <Text style={[styles.sub, { color: theme.inkSecondary }]}>
                {plural(favourites.count, 'song')}
              </Text>
            </View>
          </Pressable>
        ) : null}
        {(lists ?? []).map(list => {
          const has = held.has(list.id);
          return (
            <Pressable
              key={list.id}
              testID="sheet-playlist"
              accessibilityRole="button"
              accessibilityLabel={`${list.name}, ${plural(
                list.availableCount,
                'song',
              )}${has ? ', added, this song is in it' : ''}`}
              onPress={() => pick(list)}
              style={[styles.row, { borderBottomColor: theme.hairline }]}
            >
              <PlaylistCover collage={list.collage} />
              <View style={styles.text}>
                <Text
                  numberOfLines={2}
                  style={[styles.rowTitle, { color: theme.ink }]}
                >
                  {list.name}
                </Text>
                <Text style={[styles.sub, { color: theme.inkSecondary }]}>
                  {has
                    ? 'this song is in it'
                    : plural(list.availableCount, 'song')}
                </Text>
              </View>
              {has ? (
                <Text
                  testID="sheet-added"
                  style={[styles.added, { color: theme.primary }]}
                >
                  {'\u2713 Added'}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <Pressable
        testID="sheet-cancel"
        accessibilityRole="button"
        accessibilityLabel="Cancel"
        onPress={onClose}
        style={styles.cancel}
      >
        <Text style={[styles.link, { color: theme.primary }]}>Cancel</Text>
      </Pressable>
    </Sheet>
  );
}

/** One small sheet for New playlist and Rename (E05-REQ-04, 05, 23). */
export function NameSheet({
  testID,
  title,
  subtitle,
  confirmLabel,
  initial,
  onCancel,
  onConfirm,
}: {
  testID: string;
  title: string;
  subtitle?: string;
  confirmLabel: string;
  initial: string;
  onCancel: () => void;
  onConfirm: (name: string) => Promise<boolean>;
}) {
  const theme = useTheme();
  const { notify } = useActions();
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const valid = cleanPlaylistName(value).ok;
  // Shown whenever the name is empty, on open and after clearing (E05-REQ-05).
  const showError = !valid;
  const submit = async () => {
    if (!valid || busy) {
      return;
    }
    setBusy(true);
    try {
      await onConfirm(value);
    } catch {
      notify(MESSAGE_SAVE_FAILED);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet testID={testID} onDismiss={onCancel}>
      <View style={styles.head}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: theme.ink }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            testID="name-sheet-subtitle"
            style={[styles.sub, { color: theme.inkSecondary }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={styles.field}>
        <TextInput
          testID="playlist-name-input"
          accessibilityLabel="Playlist name"
          value={value}
          // Cut by code point in the handler: maxLength counts UTF-16 units and
          // would stop an emoji name short of 60 characters.
          onChangeText={t => setValue(limitName(t))}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={submit}
          placeholder="Playlist name"
          placeholderTextColor={theme.inkSecondary}
          style={[
            styles.input,
            {
              color: theme.ink,
              backgroundColor: theme.card,
              borderColor: showError ? theme.critical : theme.hairline,
            },
          ]}
        />
        {showError ? (
          <Text
            testID="name-error"
            accessibilityRole="alert"
            style={[styles.error, { color: theme.critical }]}
          >
            {NAME_EMPTY}
          </Text>
        ) : null}
      </View>
      <View style={styles.buttons}>
        <Pressable
          testID="name-cancel"
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          onPress={onCancel}
          style={styles.button}
        >
          <Text style={[styles.link, { color: theme.primary }]}>Cancel</Text>
        </Pressable>
        <Pressable
          testID="name-confirm"
          accessibilityRole="button"
          accessibilityLabel={confirmLabel}
          accessibilityState={{ disabled: !valid }}
          disabled={!valid}
          onPress={submit}
          style={[
            styles.button,
            styles.primary,
            { backgroundColor: theme.primary },
            !valid && styles.dim,
          ]}
        >
          <Text style={[styles.link, { color: theme.onPrimary }]}>
            {confirmLabel}
          </Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

/** + Add songs: search, round checkboxes, Add (N) (E05-REQ-20 to 22). */
export function AddSongsPicker({
  playlistId,
  playlistName,
  onClose,
}: {
  playlistId: number;
  playlistName: string;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { service, library, notify } = useActions();
  const [query, setQuery] = useState('');
  const [inPlaylist, setInPlaylist] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    service.detail(playlistId).then(d => {
      if (live && d) {
        setInPlaylist(new Set(d.entries.map(e => foldTrackKey(e.trackId))));
      }
    });
    return () => {
      live = false;
    };
  }, [service, playlistId]);

  const songs = useMemo(
    () => sortSongsByTitle(library.filter(s => s.available)),
    [library],
  );
  const shown = useMemo(() => {
    const q = foldSearch(query.trim());
    return q === ''
      ? songs
      : songs.filter(s =>
          foldSearch(
            `${displayTitle(s)} ${displayArtist(s)} ${s.album}`,
          ).includes(q),
        );
  }, [songs, query]);
  const isHeld = (s: LibrarySong) => inPlaylist.has(foldTrackKey(s.trackId));
  const chosen = useMemo(() => new Set(picked), [picked]);
  const toggle = (s: LibrarySong) =>
    !isHeld(s) &&
    setPicked(p =>
      p.includes(s.trackId)
        ? p.filter(x => x !== s.trackId)
        : [...p, s.trackId],
    );
  const add = async () => {
    const byId = new Map(songs.map(s => [s.trackId, s]));
    const chosenSongs = picked
      .map(id => byId.get(id))
      .filter((s): s is LibrarySong => !!s);
    try {
      const outcome = await service.addToPlaylist(
        playlistId,
        chosenSongs,
        'picker',
      );
      onClose();
      notify(outcome.message);
    } catch {
      notify(MESSAGE_SAVE_FAILED);
    }
  };
  const n = picked.length;
  return (
    <Sheet testID="add-songs-picker" fullHeight onDismiss={onClose}>
      <View style={styles.pickerTop}>
        <Pressable
          testID="picker-cancel"
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          onPress={onClose}
          style={styles.button}
        >
          <Text style={[styles.link, { color: theme.primary }]}>Cancel</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: theme.ink }]}
        >
          Add songs
        </Text>
        <Pressable
          testID="picker-add"
          accessibilityRole="button"
          accessibilityLabel={n > 0 ? `Add (${n})` : 'Add'}
          accessibilityState={{ disabled: n === 0 }}
          disabled={n === 0}
          onPress={add}
          style={[styles.button, n === 0 && styles.dim]}
        >
          <Text style={[styles.link, { color: theme.primary }]}>
            {n > 0 ? `Add (${n})` : 'Add'}
          </Text>
        </Pressable>
      </View>
      <TextInput
        testID="picker-search"
        accessibilityLabel="Search songs"
        value={query}
        onChangeText={setQuery}
        placeholder="Search your songs"
        placeholderTextColor={theme.inkSecondary}
        autoCorrect={false}
        autoCapitalize="none"
        style={[
          styles.input,
          styles.search,
          { color: theme.ink, backgroundColor: theme.card },
        ]}
      />
      <View style={styles.pickerList}>
        <FlashList
          data={shown}
          extraData={{ chosen, inPlaylist }}
          keyExtractor={s => s.trackId}
          renderItem={({ item }) => {
            const heldAlready = isHeld(item);
            const on = chosen.has(item.trackId);
            return (
              <Pressable
                testID="picker-row"
                accessible
                accessibilityRole="checkbox"
                accessibilityLabel={
                  heldAlready
                    ? `${displayTitle(
                        item,
                      )}, already in this playlist, unavailable to select`
                    : `${on ? 'Selected' : 'Not selected'}, ${displayTitle(
                        item,
                      )}`
                }
                accessibilityState={{ checked: on, disabled: heldAlready }}
                disabled={heldAlready}
                onPress={() => toggle(item)}
                style={[
                  styles.row,
                  { borderBottomColor: theme.hairline },
                  heldAlready && styles.dim,
                ]}
              >
                <View
                  testID={on ? 'picker-check-on' : 'picker-check-off'}
                  style={[
                    styles.check,
                    on
                      ? {
                          borderColor: theme.primary,
                          backgroundColor: theme.primary,
                        }
                      : { borderColor: theme.inkSecondary },
                  ]}
                >
                  {on ? (
                    <Text style={[styles.tick, { color: theme.onPrimary }]}>
                      {'\u2713'}
                    </Text>
                  ) : null}
                </View>
                <Cover artPath={item.artPath} />
                <View style={styles.text}>
                  <Text
                    numberOfLines={1}
                    style={[styles.rowTitle, { color: theme.ink }]}
                  >
                    {displayTitle(item)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.sub, { color: theme.inkSecondary }]}
                  >
                    {heldAlready ? 'In playlist' : displayArtist(item)}
                  </Text>
                </View>
              </Pressable>
            );
          }}
        />
      </View>
      <Text style={[styles.foot, { color: theme.inkSecondary }]}>
        {`Adding to ${playlistName}`}
      </Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8, gap: 2 },
  title: { fontSize: 18, fontWeight: '700' },
  sub: { fontSize: 15 },
  list: { maxHeight: 420 },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1 },
  rowTitle: { fontSize: 17, fontWeight: '600' },
  plus: {
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusGlyph: { fontSize: 28 },
  heart: { color: '#FFFFFF', fontSize: 22 },
  added: { fontSize: 15, fontWeight: '700' },
  cancel: {
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { fontSize: 16, fontWeight: '600' },
  field: { paddingHorizontal: 20, gap: 6 },
  input: {
    minHeight: MIN_TOUCH,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    fontSize: 17,
  },
  search: { marginHorizontal: 20, borderWidth: 0 },
  error: { fontSize: 14 },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    padding: 20,
  },
  button: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { borderRadius: 9999, paddingHorizontal: 24 },
  dim: { opacity: 0.45 },
  pickerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingTop: 8,
  },
  pickerList: { flex: 1, minHeight: 240 },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: { fontSize: 15, fontWeight: '700' },
  foot: { fontSize: 13, textAlign: 'center', padding: 8 },
});
