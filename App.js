
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import Feather from '@expo/vector-icons/Feather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEventListener } from 'expo';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import * as SplashScreen from 'expo-splash-screen';
import { Directory, File, Paths } from 'expo-file-system';
import { useVideoPlayer, VideoView } from 'expo-video';

// HOMI ACCOUNT SCREEN
import AccountScreen from './AccountScreen';

const STORAGE_KEY = '@HOMI_ITEMS_V1';
const PHOTO_FOLDER = 'homi-photos';
const INVOICE_FOLDER = 'homi-invoices';
const STARTUP_VIDEO = require('./assets/homi-splash.mp4.mp4');
const STARTUP_VIDEO_TIMEOUT_MS = 12000;

SplashScreen.preventAutoHideAsync().catch(() => {});

const C = {
  bg: '#090713',
  panel: '#181329',
  panel2: '#221A36',
  border: '#41315B',
  purple: '#B44DFF',
  softPurple: '#DEB8FF',
  white: '#FFFFFF',
  muted: '#B0A8C2',
  green: '#41E89A',
  yellow: '#FFC45B',
  red: '#FF6987',
};

const DEMO_ITEMS = [
  {
    id: 'demo-1',
    name: 'Living Room Sofa',
    brand: 'DFS',
    purchase: '2026-02-08',
    expiry: '2027-02-08',
    symbol: '🛋️',
    photoName: null,
  },
  {
    id: 'demo-2',
    name: 'Samsung TV',
    brand: 'Samsung',
    purchase: '2024-12-24',
    expiry: '2026-12-24',
    symbol: '📺',
    photoName: null,
  },
  {
    id: 'demo-3',
    name: 'Washing Machine',
    brand: 'Bosch',
    purchase: '2022-06-10',
    expiry: '2024-06-10',
    symbol: '🧺',
    photoName: null,
  },
];

const emptyForm = () => ({
  name: '',
  brand: '',
  purchase: '',
  expiry: '',
  photoName: null,
  photoUri: null,
  invoiceName: null,
  invoiceUri: null,
  invoiceType: null,
  invoiceOriginalName: null,
});

function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function formatDate(value) {
  const date = parseDate(value);

  return date
    ? date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Not added';
}

function getWarranty(item) {
  const end = parseDate(item.expiry);

  if (!end) {
    return {
      label: 'No expiry date',
      color: C.muted,
      kind: 'unknown',
      days: null,
    };
  }

  const now = new Date();

  const days = Math.round(
    (
      Date.UTC(
        end.getFullYear(),
        end.getMonth(),
        end.getDate()
      ) -
      Date.UTC(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
      )
    ) / 86400000
  );

  if (days < 0) {
    return {
      label: 'Warranty expired',
      color: C.red,
      kind: 'expired',
      days,
    };
  }

  if (days <= 30) {
    return {
      label: 'Expiring soon',
      color: C.yellow,
      kind: 'soon',
      days,
    };
  }

  return {
    label: 'Under warranty',
    color: C.green,
    kind: 'active',
    days,
  };
}

function savedFileUri(folder, name) {
  if (!name) return null;

  return new File(
    Paths.document,
    folder,
    name
  ).uri;
}

function imageExtension(uri) {
  const extension = uri
    .split('?')[0]
    .split('.')
    .pop()
    .toLowerCase();

  return ['jpg', 'jpeg', 'png', 'heic', 'webp']
    .includes(extension)
    ? extension
    : 'jpg';
}

async function copyToPermanentStorage(
  uri,
  folderName,
  extension
) {
  const directory = new Directory(
    Paths.document,
    folderName
  );

  directory.create({
    idempotent: true,
    intermediates: true,
  });

  const filename =
    `homi_${Date.now()}_` +
    `${Math.random().toString(36).slice(2, 10)}.` +
    extension;

  const source = new File(uri);
  const destination = new File(directory, filename);

  await source.copy(destination);

  return filename;
}

function deleteStoredFile(folderName, filename) {
  if (!filename) return;

  try {
    const file = new File(
      Paths.document,
      folderName,
      filename
    );

    if (file.exists) {
      file.delete();
    }
  } catch (error) {
    console.warn('File cleanup:', error);
  }
}

const ITEM_PLACEHOLDER_ICONS = new Map([
  ['\u{1F6CB}\uFE0F', 'layers'],
  ['\u{1F4FA}', 'tv'],
  ['\u{1F9FA}', 'shopping-bag'],
]);

function Tag({ label, color }) {
  return (
    <View
      style={[
        s.tag,
        {
          backgroundColor: color + '20',
          borderColor: color + '50',
        },
      ]}
    >
      <View
        style={[
          s.dot,
          { backgroundColor: color },
        ]}
      />

      <Text style={[s.tagText, { color }]}>
        {label}
      </Text>
    </View>
  );
}

function ActionButton({
  label,
  icon,
  onPress,
  secondary,
  danger,
  disabled,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        s.action,
        s.iconRow,
        secondary && s.actionSecondary,
        danger && s.actionDanger,
        disabled && { opacity: 0.5 },
      ]}
    >
      {icon && (
        <Feather name={icon} size={17} color={danger ? C.red : C.white} />
      )}
      <Text
        style={[
          s.actionText,
          danger && { color: C.red },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
}) {
  return (
    <View style={s.fieldWrap}>
      <Text style={s.fieldLabel}>
        {label}
      </Text>

      <TextInput
        style={s.fieldInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#81768F"
        autoCapitalize="sentences"
      />
    </View>
  );
}

function ProductPhoto({ uri }) {
  const [aspectRatio, setAspectRatio] = useState(1);

  return (
    <Image
      source={{ uri }}
      style={[s.productPhoto, { aspectRatio }]}
      resizeMode="contain"
      onLoad={({ nativeEvent }) => {
        const { width, height } = nativeEvent.source ?? {};
        const ratio = width / height;
        if (Number.isFinite(ratio) && width > 0 && height > 0) {
          setAspectRatio(ratio);
        }
      }}
    />
  );
}

function StartupVideo({ onFinish }) {
  const [laidOut, setLaidOut] = useState(false);
  const player = useVideoPlayer(STARTUP_VIDEO, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = true;
  });

  useEventListener(player, 'playToEnd', onFinish);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') {
      onFinish();
    }
  });

  useEffect(() => {
    if (!laidOut) return;

    SplashScreen.hideAsync().catch(() => {});

    if (player.status === 'error') {
      onFinish();
      return;
    }

    const timeout = setTimeout(onFinish, STARTUP_VIDEO_TIMEOUT_MS);
    player.play();
    return () => clearTimeout(timeout);
  }, [laidOut, onFinish, player]);

  return (
    <View style={s.startup} onLayout={() => setLaidOut(true)}>
      <StatusBar hidden />
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls={false}
        playsInline
      />
    </View>
  );
}

export default function App() {
  const [startupVideoFinished, setStartupVideoFinished] = useState(false);
  const finishStartupVideo = useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
    setStartupVideoFinished(true);
  }, []);

  const [items, setItems] = useState([]);
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [saving, setSaving] = useState(false);

  const [tab, setTab] = useState('Home');
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(emptyForm());
  const [editId, setEditId] = useState(null);

  const [infoOpen, setInfoOpen] = useState(false);
  const [photoOptions, setPhotoOptions] = useState(false);
  const [invoiceOptions, setInvoiceOptions] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadItems() {
      try {
        const saved = await AsyncStorage.getItem(
          STORAGE_KEY
        );

        if (!mounted) return;

        if (saved === null) {
          setItems(DEMO_ITEMS);
        } else {
          const parsed = JSON.parse(saved);

          if (!Array.isArray(parsed)) {
            throw new Error('Invalid item data');
          }

          setItems(parsed);
        }
      } catch (error) {
        console.warn('HOMI load:', error);

        if (mounted) {
          setStorageError(true);

          Alert.alert(
            'Storage Error',
            'Your records could not be loaded. Please do not add or edit items until this is resolved.'
          );
        }
      } finally {
        if (mounted) {
          setStorageReady(true);
        }
      }
    }

    loadItems();

    return () => {
      mounted = false;
    };
  }, []);

  async function persistItems(nextItems) {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(nextItems)
    );

    setItems(nextItems);
  }

  const selected = items.find(
    (item) => item.id === selectedId
  );

  const activeCount = items.filter((item) =>
    ['active', 'soon'].includes(
      getWarranty(item).kind
    )
  ).length;

  const soonItems = items.filter(
    (item) => getWarranty(item).kind === 'soon'
  );

  const visibleItems = useMemo(
    () =>
      items.filter((item) =>
        `${item.name} ${item.brand}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [items, search]
  );

  function changeTab(next) {
    setSelectedId(null);
    setPhotoOptions(false);
    setInvoiceOptions(false);

    if (next === 'Add Item') {
      setForm(emptyForm());
      setEditId(null);
    }

    setTab(next);
  }

  async function pickImage(kind, source) {
    try {
      let result;

      if (source === 'camera') {
        const permission =
          await ImagePicker.requestCameraPermissionsAsync();

        if (!permission.granted) {
          Alert.alert(
            'Camera Permission',
            'Please allow camera access in your phone settings.'
          );
          return;
        }

        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.8,
        });
      } else {
        result =
          await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 0.8,
          });
      }

      if (
        result.canceled ||
        !result.assets ||
        result.assets.length === 0
      ) {
        return;
      }

      const uri = result.assets[0].uri;

      if (kind === 'product') {
        setForm((previous) => ({
          ...previous,
          photoUri: uri,
          photoName: null,
        }));

        setPhotoOptions(false);
      } else {
        setForm((previous) => ({
          ...previous,
          invoiceUri: uri,
          invoiceName: null,
          invoiceType: 'image',
          invoiceOriginalName: 'Receipt photo',
        }));

        setInvoiceOptions(false);
      }
    } catch (error) {
      console.warn('Image selection:', error);

      Alert.alert(
        'Photo Error',
        'The photo could not be selected.'
      );
    }
  }

  async function pickPDF() {
    try {
      const result =
        await DocumentPicker.getDocumentAsync({
          type: 'application/pdf',
          multiple: false,
          copyToCacheDirectory: true,
        });

      if (
        result.canceled ||
        !result.assets ||
        !result.assets.length
      ) {
        return;
      }

      const asset = result.assets[0];

      if (
        asset.size &&
        asset.size > 20 * 1024 * 1024
      ) {
        Alert.alert(
          'File Too Large',
          'Please select a PDF smaller than 20 MB.'
        );
        return;
      }

      setForm((previous) => ({
        ...previous,
        invoiceUri: asset.uri,
        invoiceName: null,
        invoiceType: 'pdf',
        invoiceOriginalName:
          asset.name || 'Invoice.pdf',
      }));

      setInvoiceOptions(false);
    } catch (error) {
      console.warn('PDF selection:', error);

      Alert.alert(
        'PDF Error',
        'The PDF could not be selected.'
      );
    }
  }

  function removeProductPhoto() {
    setForm((previous) => ({
      ...previous,
      photoName: null,
      photoUri: null,
    }));

    setPhotoOptions(false);
  }

  function removeInvoice() {
    setForm((previous) => ({
      ...previous,
      invoiceName: null,
      invoiceUri: null,
      invoiceType: null,
      invoiceOriginalName: null,
    }));

    setInvoiceOptions(false);
  }

  // Opens a PDF or image directly using iOS Quick Look.
  async function viewInvoice(item) {
    if (!item?.invoiceName) {
      Alert.alert(
        'No Invoice',
        'No invoice has been added to this item.'
      );
      return;
    }

    try {
      const file = new File(
        Paths.document,
        INVOICE_FOLDER,
        item.invoiceName
      );

      if (!file.exists) {
        Alert.alert(
          'File Missing',
          'The saved invoice could not be found.'
        );
        return;
      }

      const supported = await File.canPreview(file);

      if (!supported) {
        Alert.alert(
          'Preview Unavailable',
          'This file cannot be previewed on this device.'
        );
        return;
      }

      await File.preview(file, {
        title:
          item.invoiceOriginalName ||
          'HOMI Invoice',
      });
    } catch (error) {
      console.warn('Invoice preview:', error);

      Alert.alert(
        'Preview Error',
        'The invoice could not be displayed.'
      );
    }
  }

  // Opens the native sharing options separately.
  async function shareInvoice(item) {
    if (!item?.invoiceName) {
      Alert.alert(
        'No Invoice',
        'No invoice has been added to this item.'
      );
      return;
    }

    try {
      const file = new File(
        Paths.document,
        INVOICE_FOLDER,
        item.invoiceName
      );

      if (!file.exists) {
        Alert.alert(
          'File Missing',
          'The saved invoice could not be found.'
        );
        return;
      }

      const available =
        await Sharing.isAvailableAsync();

      if (!available) {
        Alert.alert(
          'Unavailable',
          'File sharing is not available on this device.'
        );
        return;
      }

      await Sharing.shareAsync(file.uri);
    } catch (error) {
      console.warn('Share invoice:', error);

      Alert.alert(
        'Sharing Error',
        'The invoice could not be shared.'
      );
    }
  }

  async function saveItem() {
    if (saving) return;

    if (!storageReady || storageError) {
      Alert.alert(
        'Storage Unavailable',
        'Please resolve the storage problem first.'
      );
      return;
    }

    if (!form.name.trim()) {
      Alert.alert(
        'Item Name Required',
        'Please enter an item name.'
      );
      return;
    }

    if (
      (form.purchase &&
        !parseDate(form.purchase)) ||
      (form.expiry &&
        !parseDate(form.expiry))
    ) {
      Alert.alert(
        'Invalid Date',
        'Please use YYYY-MM-DD.'
      );
      return;
    }

    if (
      form.purchase &&
      form.expiry &&
      parseDate(form.expiry) <
        parseDate(form.purchase)
    ) {
      Alert.alert(
        'Invalid Date',
        'Warranty expiry must not be before purchase.'
      );
      return;
    }

    setSaving(true);

    const id =
      editId ||
      `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 9)}`;

    const oldItem = items.find(
      (item) => item.id === editId
    );

    let photoName = form.photoName;
    let invoiceName = form.invoiceName;

    let copiedPhoto = null;
    let copiedInvoice = null;

    try {
      if (form.photoUri) {
        copiedPhoto =
          await copyToPermanentStorage(
            form.photoUri,
            PHOTO_FOLDER,
            imageExtension(form.photoUri)
          );

        photoName = copiedPhoto;
      }

      if (form.invoiceUri) {
        const extension =
          form.invoiceType === 'pdf'
            ? 'pdf'
            : imageExtension(form.invoiceUri);

        copiedInvoice =
          await copyToPermanentStorage(
            form.invoiceUri,
            INVOICE_FOLDER,
            extension
          );

        invoiceName = copiedInvoice;
      }

      const item = {
        ...oldItem,
        id,
        name: form.name.trim(),
        brand: form.brand.trim(),
        purchase: form.purchase.trim(),
        expiry: form.expiry.trim(),
        symbol: oldItem?.symbol || '📦',
        photoName: photoName || null,
        invoiceName: invoiceName || null,
        invoiceType:
          form.invoiceType || null,
        invoiceOriginalName:
          form.invoiceOriginalName || null,
      };

      const nextItems = editId
        ? items.map((existing) =>
            existing.id === editId
              ? item
              : existing
          )
        : [item, ...items];

      await persistItems(nextItems);

      // Remove old attachments only after a successful save.
      if (
        oldItem?.photoName &&
        oldItem.photoName !== item.photoName
      ) {
        deleteStoredFile(
          PHOTO_FOLDER,
          oldItem.photoName
        );
      }

      if (
        oldItem?.invoiceName &&
        oldItem.invoiceName !== item.invoiceName
      ) {
        deleteStoredFile(
          INVOICE_FOLDER,
          oldItem.invoiceName
        );
      }

      setSelectedId(id);
      setEditId(null);
      setPhotoOptions(false);
      setInvoiceOptions(false);
      setTab('Items');

      Alert.alert(
        'Saved',
        'Your item and attachments have been saved.'
      );
    } catch (error) {
      console.warn('Save item:', error);

      if (copiedPhoto) {
        deleteStoredFile(
          PHOTO_FOLDER,
          copiedPhoto
        );
      }

      if (copiedInvoice) {
        deleteStoredFile(
          INVOICE_FOLDER,
          copiedInvoice
        );
      }

      Alert.alert(
        'Save Failed',
        'HOMI could not save the item or its attachments.'
      );
    } finally {
      setSaving(false);
    }
  }

  function editItem() {
    if (!selected) return;

    setForm({
      name: selected.name,
      brand: selected.brand,
      purchase: selected.purchase,
      expiry: selected.expiry,
      photoName:
        selected.photoName || null,
      photoUri: null,
      invoiceName:
        selected.invoiceName || null,
      invoiceUri: null,
      invoiceType:
        selected.invoiceType || null,
      invoiceOriginalName:
        selected.invoiceOriginalName || null,
    });

    setEditId(selected.id);
    setSelectedId(null);
    setPhotoOptions(false);
    setInvoiceOptions(false);
    setTab('Add Item');
  }

  function deleteItem() {
    if (!selected) return;

    const itemToDelete = selected;

    Alert.alert(
      'Delete Item?',
      `Delete "${itemToDelete.name}"?`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (storageError) return;

            try {
              const nextItems =
                items.filter(
                  (item) =>
                    item.id !== itemToDelete.id
                );

              await persistItems(nextItems);

              deleteStoredFile(
                PHOTO_FOLDER,
                itemToDelete.photoName
              );

              deleteStoredFile(
                INVOICE_FOLDER,
                itemToDelete.invoiceName
              );

              setSelectedId(null);
              setTab('Items');
            } catch (error) {
              Alert.alert(
                'Delete Failed',
                'The item could not be deleted.'
              );
            }
          },
        },
      ]
    );
  }

  function itemCard(item) {
    const warranty = getWarranty(item);

    const photo = savedFileUri(
      PHOTO_FOLDER,
      item.photoName
    );

    return (
      <Pressable
        key={item.id}
        style={s.itemCard}
        onPress={() => setSelectedId(item.id)}
      >
        <View style={s.itemSymbol}>
          {photo ? (
            <Image
              source={{ uri: photo }}
              style={s.itemPhoto}
            />
          ) : (
            <Feather
              name={ITEM_PLACEHOLDER_ICONS.get(item.symbol) || 'package'}
              size={30}
              color={C.softPurple}
            />
          )}
        </View>

        <View style={s.itemCopy}>
          <Text
            style={s.itemName}
            numberOfLines={1}
          >
            {item.name}
          </Text>

          <Text
            style={s.itemBrand}
            numberOfLines={1}
          >
            {item.brand || 'No brand'}
          </Text>

          <Tag
            label={warranty.label}
            color={warranty.color}
          />
        </View>

        <Feather name="chevron-right" size={20} color={C.muted} />
      </Pressable>
    );
  }

  function homeScreen() {
    return (
      <ScrollView
        contentContainerStyle={[s.scroll, s.homeScroll]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.statRow}>
          <View
            style={[
              s.statCard,
              { borderColor: '#8545DB' },
            ]}
          >
            <Feather name="package" size={23} color={C.softPurple} style={s.statIcon} />

            <Text style={s.statNumber}>
              {items.length}
            </Text>

            <Text style={s.statLabel}>
              Items
            </Text>
          </View>

          <View
            style={[
              s.statCard,
              { borderColor: '#1D9F86' },
            ]}
          >
            <Feather name="shield" size={23} color={C.green} style={s.statIcon} />

            <Text style={s.statNumber}>
              {activeCount}
            </Text>

            <Text style={s.statLabel}>
              In warranty
            </Text>
          </View>

          <View
            style={[
              s.statCard,
              { borderColor: '#9C6A2F' },
            ]}
          >
            <Feather name="clock" size={23} color={C.yellow} style={s.statIcon} />

            <Text style={s.statNumber}>
              {soonItems.length}
            </Text>

            <Text style={s.statLabel}>
              Expiring
            </Text>
          </View>
        </View>

        <View style={s.sectionRow}>
          <Text style={s.sectionTitle}>
            My Items
          </Text>

          <Pressable
            style={s.iconRow}
            onPress={() => changeTab('Items')}
          >
            <Text style={s.textLink}>See all</Text>
            <Feather name="arrow-right" size={14} color={C.softPurple} />
          </Pressable>
        </View>

        {items.length ? (
          items.slice(0, 3).map(itemCard)
        ) : (
          <Text style={s.empty}>
            No items yet. Tap Add Item to begin.
          </Text>
        )}

        <View style={s.sectionRow}>
          <Text style={s.sectionTitle}>
            Warranty Watch
          </Text>
        </View>

        <View style={s.reminderCard}>
          <Feather name="clock" size={27} color={C.yellow} />

          <View style={{ flex: 1 }}>
            <Text style={s.reminderTitle}>
              {soonItems.length
                ? `${soonItems.length} warranty expiring soon`
                : 'All caught up'}
            </Text>

            <Text style={s.reminderText}>
              {soonItems.length
                ? `${soonItems[0].name} expires in ${
                    getWarranty(
                      soonItems[0]
                    ).days
                  } days`
                : 'No warranties expiring in the next 30 days.'}
            </Text>
          </View>
        </View>

        <Text style={s.note}>
          Your records and files are saved
          on this device.
        </Text>
      </ScrollView>
    );
  }

  function itemsScreen() {
    return (
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.eyebrow}>
          YOUR COLLECTION
        </Text>

        <Text style={s.title}>
          My Items
        </Text>

        <Text style={s.subtitle}>
          Find anything you have saved.
        </Text>

        <View style={s.searchBox}>
          <Feather name="search" size={19} color={C.softPurple} style={s.searchIcon} />

          <TextInput
            style={s.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search item or brand..."
            placeholderTextColor="#968BAA"
          />
        </View>

        <Text style={s.sectionLabel}>
          {visibleItems.length}{' '}
          {visibleItems.length === 1
            ? 'ITEM'
            : 'ITEMS'}
        </Text>

        {visibleItems.length ? (
          visibleItems.map(itemCard)
        ) : (
          <Text style={s.empty}>
            Nothing found. Try another search.
          </Text>
        )}
      </ScrollView>
    );
  }

  function choiceButton(
    icon,
    title,
    subtitle,
    action
  ) {
    return (
      <Pressable
        style={s.choiceRow}
        onPress={action}
      >
        <Feather name={icon} size={22} color={C.softPurple} style={s.choiceIcon} />

        <View style={{ flex: 1 }}>
          <Text style={s.choiceTitle}>
            {title}
          </Text>

          {subtitle ? (
            <Text style={s.choiceSubtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <Feather name="chevron-right" size={20} color={C.muted} />
      </Pressable>
    );
  }

  function addScreen() {
    const previewPhoto =
      form.photoUri ||
      savedFileUri(
        PHOTO_FOLDER,
        form.photoName
      );

    const hasInvoice = Boolean(
      form.invoiceUri ||
      form.invoiceName
    );

    return (
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.eyebrow}>
          HOME PASSPORT
        </Text>

        <Text style={s.title}>
          {editId
            ? 'Edit Item'
            : 'Add New Item'}
        </Text>

        <Text style={s.subtitle}>
          Keep the details that matter.
        </Text>

        <Pressable
          style={[s.uploadBox, previewPhoto && s.productPhotoFrame]}
          onPress={() =>
            setPhotoOptions(!photoOptions)
          }
        >
          {previewPhoto ? (
            <>
              <ProductPhoto key={previewPhoto} uri={previewPhoto} />

              <View style={s.photoOverlay}>
                <Text style={s.photoOverlayText}>
                  Change Product Photo
                </Text>
              </View>
            </>
          ) : (
            <>
              <Feather name="image" size={32} color={C.softPurple} />

              <Text style={s.uploadTitle}>
                Add Product Photo
              </Text>

              <Text style={s.uploadSubtitle}>
                Camera or Gallery • Optional
              </Text>
            </>
          )}
        </Pressable>

        {photoOptions && (
          <View style={s.choicePanel}>
            {choiceButton(
              'camera',
              'Take Photo',
              'Use your camera',
              () =>
                pickImage(
                  'product',
                  'camera'
                )
            )}

            {choiceButton(
              'image',
              'Choose from Gallery',
              'Select an existing photo',
              () =>
                pickImage(
                  'product',
                  'gallery'
                )
            )}

            {previewPhoto &&
              choiceButton(
                'trash-2',
                'Remove Product Photo',
                '',
                removeProductPhoto
              )}
          </View>
        )}

        <Field
          label="Item Name *"
          value={form.name}
          onChangeText={(name) =>
            setForm((old) => ({
              ...old,
              name,
            }))
          }
          placeholder="e.g. Living Room Sofa"
        />

        <Field
          label="Brand"
          value={form.brand}
          onChangeText={(brand) =>
            setForm((old) => ({
              ...old,
              brand,
            }))
          }
          placeholder="e.g. DFS, Samsung, Bosch"
        />

        <Field
          label="Purchase Date"
          value={form.purchase}
          onChangeText={(purchase) =>
            setForm((old) => ({
              ...old,
              purchase,
            }))
          }
          placeholder="YYYY-MM-DD"
        />

        <Field
          label="Warranty Expiry"
          value={form.expiry}
          onChangeText={(expiry) =>
            setForm((old) => ({
              ...old,
              expiry,
            }))
          }
          placeholder="YYYY-MM-DD"
        />

        <Pressable
          style={s.invoiceButton}
          onPress={() =>
            setInvoiceOptions(!invoiceOptions)
          }
        >
          <Feather name="file-text" size={25} color={C.softPurple} />

          <View style={{ flex: 1 }}>
            <Text style={s.invoiceTitle}>
              {hasInvoice
                ? 'Change Invoice / Receipt'
                : 'Add Invoice / Receipt'}
            </Text>

            <Text style={s.invoiceSubtitle}>
              {hasInvoice
                ? form.invoiceOriginalName ||
                  'Invoice attached'
                : 'Photo or PDF • Optional'}
            </Text>
          </View>

          <Feather name="chevron-right" size={20} color={C.muted} />
        </Pressable>

        {invoiceOptions && (
          <View style={s.choicePanel}>
            {choiceButton(
              'camera',
              'Take Photo',
              'Photograph a paper invoice',
              () =>
                pickImage(
                  'invoice',
                  'camera'
                )
            )}

            {choiceButton(
              'image',
              'Choose from Gallery',
              'Use a saved receipt image',
              () =>
                pickImage(
                  'invoice',
                  'gallery'
                )
            )}

            {choiceButton(
              'file-text',
              'Choose PDF / File',
              'Select a PDF from your phone',
              pickPDF
            )}

            {hasInvoice &&
              choiceButton(
                'trash-2',
                'Remove Invoice',
                '',
                removeInvoice
              )}
          </View>
        )}

        <ActionButton
          icon={saving ? undefined : 'check'}
          label={
            saving
              ? 'Saving...'
              : editId
              ? 'Save Changes'
              : 'Save Item'
          }
          onPress={saveItem}
          disabled={
            saving || storageError
          }
        />
      </ScrollView>
    );
  }

  function detailsScreen() {
    if (!selected) return null;

    const warranty = getWarranty(selected);

    const photo = savedFileUri(
      PHOTO_FOLDER,
      selected.photoName
    );

    const start = parseDate(
      selected.purchase
    );

    const end = parseDate(
      selected.expiry
    );

    let remainingProgress = null;

    if (start && end && end > start) {
      const total =
        end.getTime() -
        start.getTime();

      const remaining =
        end.getTime() -
        Date.now();

      remainingProgress = Math.max(
        0,
        Math.min(
          1,
          remaining / total
        )
      );
    }

    return (
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          style={[s.iconRow, s.backButton]}
          onPress={() =>
            setSelectedId(null)
          }
        >
          <Feather name="chevron-left" size={18} color={C.softPurple} />
          <Text style={s.back}>
            Back to {tab}
          </Text>
        </Pressable>

        <View style={[s.heroPhoto, photo && s.productPhotoFrame]}>
          {photo ? (
            <ProductPhoto key={photo} uri={photo} />
          ) : (
            <>
              <Feather
                name={ITEM_PLACEHOLDER_ICONS.get(selected.symbol) || 'package'}
                size={62}
                color={C.softPurple}
              />

              <Text style={s.heroCaption}>
                No product photo added
              </Text>
            </>
          )}
        </View>

        <Text style={s.title}>
          {selected.name}
        </Text>

        <Text style={s.subtitle}>
          {selected.brand ||
            'No brand added'}
        </Text>

        <View style={s.warrantyCard}>
          <Text style={s.sectionLabel}>
            WARRANTY PASSPORT
          </Text>

          <View style={[s.iconRow, s.warrantyHeading]}>
            <Feather
              name={
                warranty.kind === 'active'
                  ? 'check-circle'
                  : warranty.kind === 'soon'
                  ? 'clock'
                  : 'slash'
              }
              size={20}
              color={warranty.color}
            />
            <Text style={[s.warrantyTitle, { color: warranty.color }]}>
              {warranty.label}
            </Text>
          </View>

          <Text style={s.warrantyDetail}>
            {warranty.days !== null &&
            warranty.days >= 0
              ? warranty.days === 0
                ? 'Expires today'
                : `${warranty.days} days remaining`
              : warranty.kind === 'expired'
              ? 'The saved expiry date has passed.'
              : 'Add an expiry date to track your warranty.'}
          </Text>

          {remainingProgress !== null && (
            <>
              <Text style={s.progressLabel}>
                Warranty time remaining
              </Text>

              <View style={s.progressTrack}>
                <View
                  style={[
                    s.progressFill,
                    {
                      width: `${
                        remainingProgress * 100
                      }%`,
                      backgroundColor:
                        warranty.color,
                    },
                  ]}
                />
              </View>
            </>
          )}
        </View>

        <View style={s.detailsCard}>
          <View style={s.detailsRow}>
            <Text style={s.detailsKey}>
              Purchase Date
            </Text>

            <Text style={s.detailsValue}>
              {formatDate(
                selected.purchase
              )}
            </Text>
          </View>

          <View style={s.line} />

          <View style={s.detailsRow}>
            <Text style={s.detailsKey}>
              Warranty Expiry
            </Text>

            <Text style={s.detailsValue}>
              {formatDate(
                selected.expiry
              )}
            </Text>
          </View>

          <View style={s.line} />

          <View style={s.detailsRow}>
            <Text style={s.detailsKey}>
              Brand
            </Text>

            <Text style={s.detailsValue}>
              {selected.brand ||
                'Not added'}
            </Text>
          </View>
        </View>

        {selected.invoiceName ? (
          <>
            <Pressable
              style={s.invoiceButton}
              onPress={() =>
                viewInvoice(selected)
              }
            >
              <Feather name="file-text" size={25} color={C.softPurple} />

              <View style={{ flex: 1 }}>
                <Text style={s.invoiceTitle}>
                  View Invoice
                </Text>

                <Text style={s.invoiceSubtitle}>
                  {selected.invoiceOriginalName ||
                    'Saved receipt'}
                </Text>
              </View>

              <Feather name="chevron-right" size={20} color={C.muted} />
            </Pressable>

            <ActionButton
              icon="share-2"
              label="Share Invoice"
              secondary
              onPress={() =>
                shareInvoice(selected)
              }
            />
          </>
        ) : (
          <Pressable
            style={s.invoiceButton}
            onPress={() =>
              Alert.alert(
                'No Invoice',
                'Edit this item to attach a receipt or PDF.'
              )
            }
          >
            <Feather name="file-text" size={25} color={C.softPurple} />

            <View style={{ flex: 1 }}>
              <Text style={s.invoiceTitle}>
                No Invoice Attached
              </Text>

              <Text style={s.invoiceSubtitle}>
                Edit this item to attach a receipt
              </Text>
            </View>

            <Feather name="chevron-right" size={20} color={C.muted} />
          </Pressable>
        )}

        <View style={s.twoButtons}>
          <View style={{ flex: 1 }}>
            <ActionButton
              icon="edit-2"
              label="Edit"
              secondary
              onPress={editItem}
            />
          </View>

          <View style={{ flex: 1 }}>
            <ActionButton
              icon="trash-2"
              label="Delete"
              secondary
              danger
              onPress={deleteItem}
            />
          </View>
        </View>
      </ScrollView>
    );
  }

  if (!startupVideoFinished) {
    return <StartupVideo onFinish={finishStartupVideo} />;
  }

  if (!storageReady) {
    return (
      <View style={s.loading}>
        <StatusBar
          barStyle="light-content"
        />

        <Feather name="home" size={65} color={C.purple} />

        <Text style={s.loadingTitle}>
          HOMI
        </Text>

        <Text style={s.loadingText}>
          Loading your home...
        </Text>
      </View>
    );
  }

  const showHomeHeader = tab === 'Home' && !selected;

  return (
    <View style={s.root}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={C.bg}
      />

      <View
        pointerEvents="none"
        style={s.glow}
      />

      <View style={s.topBar}>
        <View style={[s.headerRow, showHomeHeader && s.homeHeader]}>
          <View style={s.brandRow}>
            <View style={s.brandLogoCrop}>
              <Image
                source={require('./assets/Glowing Neon House App Icon.png')}
                style={s.brandLogo}
                resizeMode="contain"
                accessible={false}
              />
            </View>

            <View>
              <Text style={s.brand}>HOMI</Text>

              {!showHomeHeader && (
                <Text style={s.brandSmall}>Home Passport</Text>
              )}
            </View>
          </View>

          {showHomeHeader && (
            <>
              <Text style={s.homeSubtitle}>
                Everything important, in one place.
              </Text>
              <Text style={[s.eyebrow, s.homeEyebrow]}>
                YOUR DIGITAL HOME
              </Text>
            </>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="How to use HOMI"
            style={[s.infoCircle, showHomeHeader && s.homeInfoCircle]}
            onPress={() => setInfoOpen(true)}
          >
            <Feather name="info" size={23} color={C.softPurple} />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : undefined
        }
      >
        <View style={{ flex: 1 }}>
          {selected && tab !== 'Add Item' &&
          tab !== 'Account'
            ? detailsScreen()
            : tab === 'Home'
            ? homeScreen()
            : tab === 'Items'
            ? itemsScreen()
            : tab === 'Account'
            ? <AccountScreen />
            : addScreen()}
        </View>

        {/* BOTTOM NAVIGATION: INFO REPLACED BY ACCOUNT */}
        <View style={s.navBar}>
          {[
            {
              label: 'Home',
              icon: 'home',
            },
            {
              label: 'Items',
              icon: 'grid',
            },
            {
              label: 'Add Item',
              icon: 'plus-circle',
            },
            {
              label: 'Account',
              icon: 'user',
            },
          ].map((nav) => (
            <Pressable
              key={nav.label}
              style={s.navItem}
              onPress={() =>
                changeTab(nav.label)
              }
            >
              <Feather
                name={nav.icon}
                size={24}
                color={tab === nav.label ? C.purple : '#AFA5C3'}
              />

              <Text
                style={[
                  s.navText,
                  tab === nav.label && {
                    color: C.white,
                  },
                ]}
              >
                {nav.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </KeyboardAvoidingView>

      {/* INFORMATIVE MODAL: OPENED BY TOP INFO BUTTON */}
      <Modal
        visible={infoOpen}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setInfoOpen(false)
        }
      >
        <View style={s.modalBackdrop}>
          <ScrollView
            contentContainerStyle={
              s.modalScroll
            }
            showsVerticalScrollIndicator={false}
          >
            <View style={s.modalCard}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close information"
                style={s.close}
                onPress={() =>
                  setInfoOpen(false)
                }
              >
                <Feather name="x" size={24} color={C.muted} />
              </Pressable>

              <Feather name="home" size={50} color={C.purple} style={s.modalHouse} />

              <Text style={s.modalTitle}>
                How to use HOMI
              </Text>

              <Text style={s.modalIntro}>
                Your items, warranties and
                receipts — all in one place.
              </Text>

              {[
                [
                  'plus-circle',
                  'Add your items',
                  'Enter the item name, brand and dates.',
                ],
                [
                  'image',
                  'Add product photos',
                  'Take a photo or choose one from Gallery.',
                ],
                [
                  'file-text',
                  'Attach invoices',
                  'Save a receipt photo or PDF with an item.',
                ],
                [
                  'share-2',
                  'View and share',
                  'Open saved invoices directly or share them separately.',
                ],
                [
                  'shield',
                  'Track warranties',
                  'View active, expiring and expired dates.',
                ],
                [
                  'user',
                  'Create an account',
                  'Use the Account tab to sign up, log in or log out.',
                ],
                [
                  'search',
                  'Find and manage',
                  'Search, edit or delete your saved items.',
                ],
              ].map((step) => (
                <View
                  style={s.helpRow}
                  key={step[1]}
                >
                  <Feather name={step[0]} size={24} color={C.softPurple} style={s.helpIcon} />

                  <View style={{ flex: 1 }}>
                    <Text style={s.helpTitle}>
                      {step[1]}
                    </Text>

                    <Text
                      style={s.helpDescription}
                    >
                      {step[2]}
                    </Text>
                  </View>
                </View>
              ))}

              <ActionButton
                icon="check"
                label="Got it!"
                onPress={() =>
                  setInfoOpen(false)
                }
              />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  startup: {
    flex: 1,
    backgroundColor: '#000000',
  },

  root: {
    flex: 1,
    backgroundColor: C.bg,
  },

  loading: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loadingTitle: {
    color: C.white,
    fontSize: 35,
    fontWeight: '900',
    letterSpacing: 3,
  },

  loadingText: {
    color: C.muted,
    marginTop: 12,
  },

  glow: {
    position: 'absolute',
    top: 60,
    right: -135,
    width: 290,
    height: 240,
    borderRadius: 160,
    backgroundColor: '#261044',
    opacity: 0.68,
  },

  topBar: {
    paddingTop:
      Platform.OS === 'ios'
        ? 56
        : (StatusBar.currentHeight || 24) + 14,
    paddingHorizontal: 22,
    paddingBottom: 4,
  },

  headerRow: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
  },

  homeHeader: {
    gap: 3,
  },

  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  brandLogoCrop: {
    width: 84,
    height: 72,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },

  brandLogo: {
    width: 120,
    height: 120,
  },

  brand: {
    color: C.white,
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 1.5,
  },

  brandSmall: {
    color: C.muted,
    fontSize: 11,
    marginTop: -2,
  },

  infoCircle: {
    position: 'absolute',
    right: 0,
    width: 31,
    height: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },

  homeInfoCircle: {
    top: 0,
  },

  scroll: {
    paddingHorizontal: 22,
    paddingTop: 15,
    paddingBottom: 32,
  },

  homeScroll: {
    paddingTop: 8,
  },

  homeSubtitle: {
    color: C.muted,
    fontSize: 13,
    textAlign: 'center',
  },

  homeEyebrow: {
    textAlign: 'center',
  },

  eyebrow: {
    color: C.softPurple,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: '800',
  },

  title: {
    color: C.white,
    fontSize: 28,
    fontWeight: '800',
    marginTop: 5,
  },

  subtitle: {
    color: C.muted,
    fontSize: 13,
    marginTop: 5,
    marginBottom: 22,
  },

  statRow: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 25,
  },

  statCard: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderRadius: 17,
    alignItems: 'center',
  },

  statIcon: {
    marginBottom: 3,
  },

  statNumber: {
    fontSize: 25,
    color: C.white,
    fontWeight: '800',
  },

  statLabel: {
    color: C.muted,
    fontSize: 10,
    marginTop: 3,
  },

  sectionRow: {
    marginTop: 5,
    marginBottom: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  sectionTitle: {
    color: C.white,
    fontSize: 19,
    fontWeight: '700',
  },

  sectionLabel: {
    color: C.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 12,
  },

  textLink: {
    color: C.softPurple,
    fontSize: 12,
    fontWeight: '700',
  },

  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 17,
    padding: 10,
    marginBottom: 9,
    minHeight: 86,
  },

  itemSymbol: {
    width: 65,
    height: 64,
    backgroundColor: C.panel2,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
    overflow: 'hidden',
  },

  itemPhoto: {
    width: '100%',
    height: '100%',
  },

  itemCopy: {
    flex: 1,
    alignItems: 'flex-start',
  },

  itemName: {
    color: C.white,
    fontWeight: '800',
    fontSize: 14,
  },

  itemBrand: {
    color: C.muted,
    fontSize: 12,
    marginTop: 2,
    marginBottom: 5,
  },

  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 3,
    paddingHorizontal: 8,
    gap: 5,
  },

  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },

  tagText: {
    fontSize: 10,
    fontWeight: '700',
  },

  reminderCard: {
    backgroundColor: C.panel2,
    padding: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },

  reminderTitle: {
    color: C.white,
    fontWeight: '700',
    fontSize: 13,
  },

  reminderText: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },

  note: {
    color: '#827A94',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 20,
  },

  searchBox: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.panel,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginBottom: 24,
  },

  searchIcon: {
    marginRight: 8,
  },

  searchInput: {
    flex: 1,
    color: C.white,
    height: 48,
    fontSize: 14,
  },

  empty: {
    color: C.muted,
    textAlign: 'center',
    marginTop: 30,
    fontSize: 13,
  },

  uploadBox: {
    height: 155,
    backgroundColor: C.panel,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.purple,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    overflow: 'hidden',
  },

  uploadTitle: {
    color: C.white,
    fontWeight: '800',
    fontSize: 15,
    marginTop: 6,
  },

  uploadSubtitle: {
    color: C.muted,
    fontSize: 11,
    marginTop: 5,
  },

  productPhoto: {
    width: '100%',
  },

  photoOverlay: {
    alignSelf: 'stretch',
    backgroundColor: '#090713D9',
    paddingVertical: 9,
    alignItems: 'center',
  },

  photoOverlayText: {
    color: C.white,
    fontWeight: '700',
    fontSize: 12,
  },

  choicePanel: {
    backgroundColor: C.panel2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 15,
    marginBottom: 18,
    overflow: 'hidden',
  },

  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 61,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },

  choiceIcon: {
    width: 32,
    textAlign: 'center',
  },

  choiceTitle: {
    color: C.white,
    fontWeight: '700',
    fontSize: 13,
  },

  choiceSubtitle: {
    color: C.muted,
    fontSize: 11,
    marginTop: 4,
  },

  fieldWrap: {
    marginBottom: 14,
  },

  fieldLabel: {
    color: C.white,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },

  fieldInput: {
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    height: 48,
    paddingHorizontal: 14,
    color: C.white,
    fontSize: 14,
  },

  invoiceButton: {
    backgroundColor: C.panel2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
    marginBottom: 17,
  },

  invoiceTitle: {
    color: C.white,
    fontSize: 13,
    fontWeight: '700',
  },

  invoiceSubtitle: {
    color: C.muted,
    fontSize: 11,
    marginTop: 4,
  },

  action: {
    backgroundColor: C.purple,
    borderRadius: 15,
    minHeight: 50,
    paddingHorizontal: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },

  actionSecondary: {
    backgroundColor: C.panel2,
    borderColor: C.border,
    borderWidth: 1,
  },

  actionDanger: {
    borderColor: '#73314F',
    backgroundColor: '#381C32',
  },

  actionText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '800',
  },

  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  backButton: {
    alignSelf: 'flex-start',
    marginBottom: 15,
  },

  back: {
    color: C.softPurple,
    fontSize: 14,
    fontWeight: '700',
  },

  heroPhoto: {
    height: 192,
    backgroundColor: C.panel2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    overflow: 'hidden',
  },

  productPhotoFrame: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 300,
    height: 'auto',
  },

  heroCaption: {
    color: C.muted,
    fontSize: 11,
    marginTop: 8,
  },

  warrantyCard: {
    backgroundColor: '#152634',
    borderWidth: 1,
    borderColor: '#316F67',
    borderRadius: 18,
    padding: 17,
    marginBottom: 14,
  },

  warrantyHeading: {
    marginBottom: 7,
  },

  warrantyTitle: {
    flexShrink: 1,
    fontSize: 20,
    fontWeight: '800',
  },

  warrantyDetail: {
    color: C.white,
    fontSize: 12,
  },

  progressLabel: {
    color: C.muted,
    fontSize: 11,
    marginTop: 14,
  },

  progressTrack: {
    backgroundColor: '#3F4057',
    borderRadius: 7,
    height: 8,
    marginTop: 7,
    overflow: 'hidden',
  },

  progressFill: {
    height: 8,
    borderRadius: 7,
  },

  detailsCard: {
    backgroundColor: C.panel,
    borderRadius: 16,
    borderColor: C.border,
    borderWidth: 1,
    paddingHorizontal: 14,
    marginBottom: 10,
  },

  detailsRow: {
    minHeight: 51,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },

  detailsKey: {
    color: C.muted,
    fontSize: 12,
  },

  detailsValue: {
    color: C.white,
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },

  line: {
    height: 1,
    backgroundColor: C.border,
  },

  twoButtons: {
    flexDirection: 'row',
    gap: 10,
  },

  navBar: {
    backgroundColor: '#151122',
    borderTopWidth: 1,
    borderTopColor: C.border,
    flexDirection: 'row',
    paddingTop: 11,
    paddingBottom:
      Platform.OS === 'ios'
        ? 22
        : 12,
    paddingHorizontal: 10,
  },

  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },

  navText: {
    color: '#AFA5C3',
    fontSize: 10,
    fontWeight: '700',
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: '#000000B8',
  },

  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 40,
  },

  modalCard: {
    backgroundColor: '#191329',
    borderWidth: 1,
    borderColor: '#76509C',
    borderRadius: 26,
    padding: 22,
    paddingTop: 27,
  },

  close: {
    position: 'absolute',
    right: 15,
    top: 9,
    zIndex: 2,
    padding: 8,
  },

  modalHouse: {
    alignSelf: 'center',
  },

  modalTitle: {
    color: C.white,
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 6,
  },

  modalIntro: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },

  helpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 15,
  },

  helpIcon: {
    width: 38,
    textAlign: 'center',
  },

  helpTitle: {
    color: C.white,
    fontSize: 13,
    fontWeight: '800',
  },

  helpDescription: {
    color: C.muted,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 16,
  },
});
