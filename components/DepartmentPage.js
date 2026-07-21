import React, { useRef, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, Text, View, ScrollView, TouchableOpacity, Animated, Platform, TextInput, PanResponder, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { ClipPath, Defs, G, LinearGradient as SvgLinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { colors, typography, spacing, borderRadius, shadows } from '../constants/theme';
import { DepartmentAPI, getAuthToken, isApiConfigured } from '../services/api';

const folderPageBackground = colors.background;
const folderSvgWidth = 380;
const folderSvgHeight = 160;

const getFolderShapePath = (folderWidth, folderHeight) => {
  const radius = 24;
  const tabRight = 148;
  const bodyTop = 24;

  return [
    `M ${radius} 0`,
    `H ${tabRight}`,
    `C ${tabRight + 22} 0 ${tabRight + 20} ${bodyTop} ${tabRight + 48} ${bodyTop}`,
    `H ${folderWidth - radius}`,
    `C ${folderWidth - radius * 0.45} ${bodyTop} ${folderWidth} ${bodyTop + radius * 0.45} ${folderWidth} ${bodyTop + radius}`,
    `V ${folderHeight - radius}`,
    `C ${folderWidth} ${folderHeight - radius * 0.45} ${folderWidth - radius * 0.45} ${folderHeight} ${folderWidth - radius} ${folderHeight}`,
    `H ${radius}`,
    `C ${radius * 0.45} ${folderHeight} 0 ${folderHeight - radius * 0.45} 0 ${folderHeight - radius}`,
    `V ${radius}`,
    `C 0 ${radius * 0.45} ${radius * 0.45} 0 ${radius} 0`,
    'Z',
  ].join(' ');
};

const getManageInsetPath = (folderWidth) => {
  const radius = 24;
  const tabRight = 148;
  const bodyTop = 24;
  const tabCurveEnd = tabRight + 48;
  const rightCurveStart = folderWidth - radius;
  const insetBottom = bodyTop + 8;

  return [
    `M ${tabRight} 0`,
    `H ${rightCurveStart}`,
    `C ${rightCurveStart + radius * 0.55} 0 ${folderWidth} ${radius * 0.45} ${folderWidth} ${radius}`,
    `V ${insetBottom}`,
    `C ${folderWidth} ${bodyTop + 4} ${rightCurveStart + radius * 0.45} ${bodyTop} ${rightCurveStart} ${bodyTop}`,
    `H ${tabCurveEnd}`,
    `C ${tabRight + 20} ${bodyTop} ${tabRight + 22} 0 ${tabRight} 0`,
    'Z',
  ].join(' ');
};

const getPaperShapePath = (paperWidth, paperHeight) => {
  const rightSoftCut = Math.max(22, paperWidth * 0.22);
  const cutDrop = Math.max(16, paperHeight * 0.36);
  const radius = Math.min(14, paperHeight * 0.24);
  const rightX = paperWidth;
  const bottomY = paperHeight;

  return [
    `M ${radius} 0`,
    `H ${paperWidth - rightSoftCut}`,
    `C ${paperWidth - rightSoftCut * 0.58} 0 ${paperWidth - rightSoftCut * 0.45} ${cutDrop * 0.28} ${paperWidth - rightSoftCut * 0.29} ${cutDrop * 0.55}`,
    `C ${paperWidth - rightSoftCut * 0.15} ${cutDrop * 0.78} ${paperWidth - radius * 0.8} ${cutDrop} ${rightX - 2} ${cutDrop}`,
    `V ${bottomY - radius}`,
    `C ${rightX - 2} ${bottomY - radius * 0.45} ${rightX - radius * 0.45} ${bottomY} ${rightX - radius} ${bottomY}`,
    `H ${radius}`,
    `C ${radius * 0.45} ${bottomY} 0 ${bottomY - radius * 0.45} 0 ${bottomY - radius}`,
    `V ${radius}`,
    `C 0 ${radius * 0.45} ${radius * 0.45} 0 ${radius} 0`,
    'Z',
  ].join(' ');
};

const normalizeDepartmentRows = (rows = [], fallbackNames = []) => {
  const fallbackCounts = [2, 12, 43, 36, 18, 24];
  if (Array.isArray(rows) && rows.length) {
    return rows.map((department, index) => ({
      ...department,
      id: String(department?.id || department?._id || department?.name || index),
      name: department?.name || fallbackNames[index] || '未命名科室',
      fileCount: Number(department?.fileCount ?? department?.filesCount ?? fallbackCounts[index % fallbackCounts.length] ?? 0),
      knowledgePointCount: Number(department?.knowledgePointCount ?? 0),
      remote: Boolean(department?.id || department?._id),
    }));
  }

  return fallbackNames.map((name, index) => ({
    id: `local-${name}-${index}`,
    name,
    fileCount: fallbackCounts[index % fallbackCounts.length],
    knowledgePointCount: 0,
    remote: false,
  }));
};

const DepartmentPage = ({ profession, onBack, onDepartmentPress, userDepartment, userSection, checkFilePermission }) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  // 动画值
  const pageOpacity = useRef(new Animated.Value(0)).current;
  const pageTranslateY = useRef(new Animated.Value(15)).current;
  const departmentsOpacity = useRef(new Animated.Value(0)).current;
  const departmentsTranslateY = useRef(new Animated.Value(20)).current;
  const sheetDragY = useRef(new Animated.Value(0)).current;
  const sheetScrollY = useRef(0);
  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [pressedCardIndex, setPressedCardIndex] = useState(null);
  const [remoteDepartments, setRemoteDepartments] = useState([]);
  const [sectionsLoading, setSectionsLoading] = useState(false);
  const [sectionsError, setSectionsError] = useState('');
  const [sectionsRemote, setSectionsRemote] = useState(false);

  const folderPalettes = [
    { gradient: ['#2D7F90', colors.primaryDark], accent: colors.primaryLight },
    { gradient: ['#3A9B86', '#176B56'], accent: colors.secondary },
    { gradient: ['#6F91D8', '#3D68B4'], accent: colors.professions['地测防治水'] },
    { gradient: ['#E6A83A', '#B97816'], accent: colors.accent },
    { gradient: ['#D87162', '#A64136'], accent: colors.professions['应急指挥'] },
    { gradient: ['#C47BB0', '#8C4C82'], accent: colors.professions['安全监管'] },
  ];

  const getFolderPalette = (index) => folderPalettes[index % folderPalettes.length];

  const getFolderPapers = (index, fileCount = 0) => {
    const paperSets = [
      [
        { width: 86, height: 46, top: 37, left: 128, rotate: -8, opacity: 0.97 },
        { width: 90, height: 44, top: 38, left: 200, rotate: 6, opacity: 0.92 },
      ],
      [
        { width: 84, height: 44, top: 44, left: 74, rotate: -7, opacity: 0.9 },
        { width: 92, height: 46, top: 37, left: 152, rotate: -4, opacity: 0.96 },
        { width: 84, height: 42, top: 43, left: 246, rotate: 7, opacity: 0.9 },
      ],
      [
        { width: 84, height: 44, top: 43, left: 76, rotate: -8, opacity: 0.92 },
        { width: 94, height: 46, top: 38, left: 154, rotate: -5, opacity: 0.97 },
        { width: 84, height: 42, top: 44, left: 248, rotate: 7, opacity: 0.9 },
      ],
      [
        { width: 86, height: 44, top: 39, left: 136, rotate: -7, opacity: 0.95 },
        { width: 88, height: 44, top: 39, left: 204, rotate: 6, opacity: 0.9 },
      ],
    ];

    const selectedSet = paperSets[(index + fileCount) % paperSets.length];
    return selectedSet.map((paper, paperIndex) => ({
      ...paper,
      zIndex: 4 + paperIndex,
    }));
  };
  
  const fallbackDepartments = useMemo(() => (
    normalizeDepartmentRows([], profession?.subcategories || [])
  ), [profession]);

  const departmentsData = useMemo(() => (
    sectionsRemote ? remoteDepartments : fallbackDepartments
  ), [fallbackDepartments, remoteDepartments, sectionsRemote]);

  const refreshSections = async () => {
    if (!profession) return [];

    const preloadedSections = normalizeDepartmentRows(profession.sections || [], profession.subcategories || []);
    if (!isApiConfigured() || !getAuthToken()) {
      setRemoteDepartments([]);
      setSectionsRemote(false);
      setSectionsError('');
      return fallbackDepartments;
    }

    if (preloadedSections.length) {
      setRemoteDepartments(preloadedSections);
      setSectionsRemote(true);
    }

    setSectionsLoading(true);
    setSectionsError('');
    try {
      const result = await DepartmentAPI.getSections({
        professionId: profession.remote ? profession.id || profession._id : undefined,
        professionName: profession.name,
      });
      const rows = Array.isArray(result) ? result : result?.sections || [];

      if (result?.fallback) {
        setRemoteDepartments([]);
        setSectionsRemote(false);
        setSectionsError(result.error || '后端科室目录读取失败，已显示本地目录');
        return fallbackDepartments;
      }

      const normalized = normalizeDepartmentRows(rows, []);
      setRemoteDepartments(normalized);
      setSectionsRemote(true);
      return normalized;
    } catch (error) {
      setRemoteDepartments([]);
      setSectionsRemote(false);
      setSectionsError(error?.message || '科室目录读取失败，已显示本地目录');
      return fallbackDepartments;
    } finally {
      setSectionsLoading(false);
    }
  };

  const departmentSummary = useMemo(() => {
    const fileTotal = departmentsData.reduce((sum, department) => sum + (department.fileCount || 0), 0);
    return {
      roomTotal: departmentsData.length,
      fileTotal,
    };
  }, [departmentsData]);

  const filteredDepartmentsData = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return departmentsData;
    return departmentsData.filter((department) => department.name.toLowerCase().includes(keyword));
  }, [departmentsData, searchText]);

  const dismissByDrag = () => {
    Animated.timing(sheetDragY, {
      toValue: 360,
      duration: 160,
      useNativeDriver: true,
    }).start(() => {
      sheetDragY.setValue(0);
      onBack?.();
    });
  };

  const returnSheet = () => {
    Animated.spring(sheetDragY, {
      toValue: 0,
      friction: 9,
      tension: 90,
      useNativeDriver: true,
    }).start();
  };

  const sheetPanResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gestureState) => {
      const isPullingDown = gestureState.dy > 10;
      const isMostlyVertical = Math.abs(gestureState.dy) > Math.abs(gestureState.dx) * 1.25;
      return sheetScrollY.current <= 2 && isPullingDown && isMostlyVertical;
    },
    onPanResponderMove: (_, gestureState) => {
      if (gestureState.dy > 0) {
        sheetDragY.setValue(gestureState.dy);
      }
    },
    onPanResponderRelease: (_, gestureState) => {
      const shouldDismiss = gestureState.dy > 86 || gestureState.vy > 0.85;
      if (shouldDismiss) {
        dismissByDrag();
      } else {
        returnSheet();
      }
    },
    onPanResponderTerminate: returnSheet,
  }), [onBack, sheetDragY]);

  const sheetTranslateY = sheetDragY.interpolate({
    inputRange: [0, 360],
    outputRange: [0, 360],
    extrapolate: 'clamp',
  });

  const sheetScale = sheetDragY.interpolate({
    inputRange: [0, 260],
    outputRange: [1, 0.985],
    extrapolate: 'clamp',
  });

  const backdropOpacity = sheetDragY.interpolate({
    inputRange: [0, 240],
    outputRange: [1, 0.38],
    extrapolate: 'clamp',
  });

  const handleScaleX = sheetDragY.interpolate({
    inputRange: [0, 140],
    outputRange: [1, 1.35],
    extrapolate: 'clamp',
  });

  useEffect(() => {
    setSearchText('');
    refreshSections();
  }, [profession?.id, profession?.name]);
  
  // 启动动画
  useEffect(() => {
    Animated.sequence([
      // 页面整体进入动画
      Animated.parallel([
        Animated.timing(pageOpacity, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(pageTranslateY, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
      ]),
      // 科室卡片动画
      Animated.parallel([
        Animated.timing(departmentsOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(departmentsTranslateY, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [profession]);

  useEffect(() => {
    if (Platform.OS === 'web') return undefined;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack?.();
      return true;
    });

    return () => subscription.remove();
  }, [onBack]);

  useEffect(() => {
    sheetDragY.setValue(0);
    sheetScrollY.current = 0;
  }, [profession, sheetDragY]);

  if (!profession) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <MaterialCommunityIcons name="alert-circle" size={48} color={colors.error} />
          <Text style={styles.errorText}>专业信息不存在</Text>
          <TouchableOpacity 
            style={[styles.backButton, { backgroundColor: colors.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: borderRadius.button }]} 
            onPress={onBack}
          >
            <Text style={[styles.backButtonText, { color: colors.white }]}>返回资料</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <Animated.View 
      style={[
        styles.sheetOverlay,
        {
          opacity: pageOpacity,
          transform: [{ translateY: pageTranslateY }]
        }
      ]}
    >
      <TouchableOpacity style={styles.sheetBackdropTouchable} onPress={onBack} activeOpacity={1}>
        <Animated.View style={[styles.sheetBackdrop, { opacity: backdropOpacity }]} />
      </TouchableOpacity>
      <Animated.View
        {...sheetPanResponder.panHandlers}
        style={[
          styles.sheetPanel,
          isWide && styles.sheetPanelWide,
          {
            transform: [
              { translateY: sheetTranslateY },
              { scale: sheetScale },
            ],
          },
        ]}
      >
        <Animated.View style={[styles.sheetHandle, { transform: [{ scaleX: handleScaleX }] }]} />
        <ScrollView 
          style={styles.content} 
          contentContainerStyle={[styles.contentContainer, isWide && styles.contentContainerWide]}
          onScroll={(event) => {
            sheetScrollY.current = event.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          {/* 下属科室 */}
        <Animated.View 
          style={[
            styles.departmentsSection,
            {
              opacity: departmentsOpacity,
              transform: [{ translateY: departmentsTranslateY }]
            }
          ]}
        >
          <View style={styles.headerControls}>
            <TouchableOpacity style={styles.backToProfessionButton} onPress={onBack} activeOpacity={0.72}>
              <MaterialCommunityIcons name="chevron-left" size={22} color={colors.text} />
              <Text style={styles.backToProfessionText} numberOfLines={1}>{profession.name}</Text>
            </TouchableOpacity>
            <View style={styles.headerActionGroup}>
              <TouchableOpacity
                style={[styles.sectionSearchButton, sectionsLoading && styles.sectionActionDisabled]}
                onPress={refreshSections}
                disabled={sectionsLoading}
                activeOpacity={0.72}
                accessibilityRole="button"
                accessibilityLabel="刷新科室目录"
              >
                {sectionsLoading
                  ? <ActivityIndicator size="small" color={colors.primary} />
                  : <MaterialCommunityIcons name="refresh" size={20} color={colors.primary} />}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sectionSearchButton, isSearchVisible && styles.sectionSearchButtonActive]}
                onPress={() => {
                  setIsSearchVisible((visible) => !visible);
                  if (isSearchVisible) setSearchText('');
                }}
                activeOpacity={0.72}
                accessibilityRole="button"
                accessibilityLabel={isSearchVisible ? '关闭科室搜索' : '搜索科室'}
              >
                <MaterialCommunityIcons name={isSearchVisible ? 'close' : 'magnify'} size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>选择科室</Text>
              <Text style={styles.sectionCaption} numberOfLines={2}>
                {sectionsRemote ? '后端同步科室' : '本地科室目录'} · {profession.description}
              </Text>
            </View>
            <View style={styles.sectionHeaderMark}>
              <MaterialCommunityIcons name="folder-multiple-outline" size={22} color={colors.primary} />
            </View>
          </View>
          {!!sectionsError && (
            <View style={styles.sectionStatusMessage}>
              <MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.errorText} />
              <Text style={styles.sectionStatusMessageText}>{sectionsError}</Text>
            </View>
          )}
          <View style={styles.summaryPanel}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{departmentSummary.roomTotal}</Text>
              <Text style={styles.summaryLabel}>科室</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{departmentSummary.fileTotal}</Text>
              <Text style={styles.summaryLabel}>文件</Text>
            </View>
          </View>
          {isSearchVisible && (
            <View style={styles.inlineSearchContainer}>
              <MaterialCommunityIcons name="magnify" size={18} color={colors.subtext} />
              <TextInput
                style={styles.inlineSearchInput}
                placeholder="搜索科室"
                placeholderTextColor={colors.subtext}
                value={searchText}
                onChangeText={setSearchText}
                autoFocus
              />
            </View>
          )}
          {filteredDepartmentsData.length > 0 ? (
            <View style={[styles.departmentGrid, isWide && styles.departmentGridWide]}>
              {filteredDepartmentsData.map((department, index) => {
                const folderPalette = getFolderPalette(index);
                const folderGradientId = `department-folder-gradient-${index}`;
                const folderBackClipId = `department-folder-back-clip-${index}`;
                const folderFrontClipId = `department-folder-front-clip-${index}`;
                const folderFrontGradientId = `department-folder-front-gradient-${index}`;
                const manageInsetGradientId = `department-manage-inset-gradient-${index}`;
                const manageInsetPath = getManageInsetPath(folderSvgWidth);
                const departmentManageable = department?.canManage === true
                  || Boolean(checkFilePermission?.(profession.name, department.name, 'manageSection'));
                return (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.departmentFolderCard,
                      isWide && styles.departmentCardWide,
                      departmentManageable && styles.departmentFolderCardManageable,
                      { shadowColor: folderPalette.accent },
                      pressedCardIndex === index && styles.departmentFolderCardPressed,
                    ]}
                    activeOpacity={0.85}
                    onPressIn={() => setPressedCardIndex(index)}
                    onPressOut={() => setPressedCardIndex(null)}
                    onPress={() => onDepartmentPress(department.name)}
                    accessibilityRole="button"
                    accessibilityLabel={`${department.name}，${department.fileCount || 0} 个已生效文件${departmentManageable ? '，可管理' : ''}`}
                  >
                    <View style={styles.departmentFolderSurface}>
                      <Svg
                        style={[styles.folderShapeSvg, !departmentManageable && styles.folderSvgMuted]}
                        width="100%"
                        height="100%"
                        viewBox={`0 0 ${folderSvgWidth} ${folderSvgHeight}`}
                        preserveAspectRatio="none"
                      >
                        <Defs>
                          <SvgLinearGradient id={folderGradientId} x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0%" stopColor={folderPalette.gradient[0]} />
                            <Stop offset="100%" stopColor={folderPalette.gradient[1]} />
                          </SvgLinearGradient>
                          <ClipPath id={folderBackClipId}>
                            <Path d={getFolderShapePath(folderSvgWidth, folderSvgHeight)} />
                          </ClipPath>
                        </Defs>
                        <Path d={getFolderShapePath(folderSvgWidth, folderSvgHeight)} fill={`url(#${folderGradientId})`} />
                        <Rect
                          x="0"
                          y="0"
                          width={folderSvgWidth}
                          height="70"
                          fill="rgba(255,255,255,0.06)"
                          clipPath={`url(#${folderBackClipId})`}
                        />
                        <Rect
                          x="0"
                          y="50"
                          width={folderSvgWidth}
                          height="22"
                          fill="rgba(0,0,0,0.045)"
                          clipPath={`url(#${folderBackClipId})`}
                        />
                      </Svg>
                      {departmentManageable ? (
                        <Svg
                          style={styles.departmentManageInsetSvg}
                          pointerEvents="none"
                          width="100%"
                          height="100%"
                          viewBox={`0 0 ${folderSvgWidth} ${folderSvgHeight}`}
                          preserveAspectRatio="none"
                        >
                          <Defs>
                            <SvgLinearGradient id={manageInsetGradientId} x1="0" y1="0" x2="0" y2="1">
                              <Stop offset="0%" stopColor={colors.surfaceSoft} stopOpacity="0.98" />
                              <Stop offset="100%" stopColor={colors.background} stopOpacity="0.92" />
                            </SvgLinearGradient>
                          </Defs>
                          <Path
                            d={manageInsetPath}
                            fill={`url(#${manageInsetGradientId})`}
                          />
                          <Path
                            d={manageInsetPath}
                            fill={folderPalette.accent}
                            fillOpacity={0.055}
                          />
                          <Path
                            d={manageInsetPath}
                            fill="none"
                            stroke={folderPalette.accent}
                            strokeOpacity={0.34}
                            strokeWidth={1.25}
                          />
                        </Svg>
                      ) : null}
                      <Svg
                        style={[styles.folderPaperSvg, !departmentManageable && styles.folderPaperSvgMuted]}
                        width="100%"
                        height="100%"
                        viewBox={`0 0 ${folderSvgWidth} ${folderSvgHeight}`}
                        preserveAspectRatio="none"
                      >
                        <Defs>
                          <ClipPath id={`${folderBackClipId}-papers`}>
                            <Path d={getFolderShapePath(folderSvgWidth, folderSvgHeight)} />
                          </ClipPath>
                        </Defs>
                        {getFolderPapers(index, department.fileCount).map((paper, paperIndex) => (
                          <G
                            key={paperIndex}
                            opacity={paper.opacity}
                            transform={`translate(${paper.left} ${paper.top}) rotate(${paper.rotate} ${paper.width / 2} ${paper.height / 2})`}
                            clipPath={`url(#${folderBackClipId}-papers)`}
                          >
                            <Path d={getPaperShapePath(paper.width, paper.height)} fill="rgba(15,23,42,0.1)" transform="translate(0 3)" />
                            <Path d={getPaperShapePath(paper.width, paper.height)} fill="rgba(255,255,255,0.96)" />
                            <Rect
                              x={Math.round(paper.width * 0.16)}
                              y={Math.round(paper.height * 0.24)}
                              width={Math.round(paper.width * 0.5)}
                              height={Math.max(4, Math.round(paper.height * 0.1))}
                              rx={4}
                              fill="rgba(196,202,210,0.5)"
                            />
                          </G>
                        ))}
                      </Svg>
                      <Svg
                        style={[styles.folderFrontCoverSvg, !departmentManageable && styles.folderSvgMuted]}
                        width="100%"
                        height="100%"
                        viewBox={`0 0 ${folderSvgWidth} ${folderSvgHeight}`}
                        preserveAspectRatio="none"
                      >
                        <Defs>
                          <ClipPath id={folderFrontClipId}>
                            <Path d={getFolderShapePath(folderSvgWidth, folderSvgHeight)} />
                          </ClipPath>
                          <SvgLinearGradient id={folderFrontGradientId} x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0%" stopColor={folderPalette.gradient[0]} stopOpacity="0.96" />
                            <Stop offset="100%" stopColor={folderPalette.gradient[1]} stopOpacity="1" />
                          </SvgLinearGradient>
                        </Defs>
                        <Rect
                          x="0"
                          y="73"
                          width={folderSvgWidth}
                          height={folderSvgHeight - 73}
                          fill={`url(#${folderFrontGradientId})`}
                          clipPath={`url(#${folderFrontClipId})`}
                        />
                        <Rect
                          x="0"
                          y="72"
                          width={folderSvgWidth}
                          height="1.25"
                          fill="rgba(255,255,255,0.35)"
                          clipPath={`url(#${folderFrontClipId})`}
                        />
                      </Svg>
                      {departmentManageable ? (
                        <View
                          pointerEvents="none"
                          style={[styles.departmentManageBadge, !isWide && styles.departmentManageBadgeMobile]}
                        >
                          {['可', '管', '理'].map((manageGlyph) => (
                            <Text
                              key={manageGlyph}
                              style={[
                                styles.departmentManageBadgeGlyph,
                                { color: folderPalette.gradient[1] },
                                !isWide && styles.departmentManageBadgeGlyphMobile,
                              ]}
                            >
                              {manageGlyph}
                            </Text>
                          ))}
                        </View>
                      ) : null}
                      <View style={styles.folderFooter}>
                        <View style={styles.folderFooterCopy}>
                          <Text style={styles.departmentFolderName} numberOfLines={1}>{department.name}</Text>
                          <Text style={styles.departmentFolderMeta}>{department.fileCount || 0} 个文件</Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="folder-search-outline" size={64} color={colors.subtext} />
              <Text style={styles.emptyTitle}>{searchText ? '未找到匹配的科室' : '暂无下属科室'}</Text>
              <Text style={styles.emptyHint}>
                {searchText
                  ? '尝试输入其他科室名称'
                  : `该"${profession.name}"专业下还没有创建下属科室\n您可以添加第一个科室开始使用`}
              </Text>
              {!searchText && (
                <TouchableOpacity 
                  style={[styles.emptyButton, sectionsLoading && styles.sectionActionDisabled]}
                  onPress={refreshSections}
                  disabled={sectionsLoading}
                  activeOpacity={0.7}
                >
                  {sectionsLoading
                    ? <ActivityIndicator size="small" color={colors.white} />
                    : <MaterialCommunityIcons name="refresh" size={20} color={colors.white} />}
                  <Text style={styles.emptyButtonText}>刷新科室</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          
        </Animated.View>
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: folderPageBackground,
  },
  sheetOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 900,
    justifyContent: 'flex-end',
  },
  sheetBackdropTouchable: {
    ...StyleSheet.absoluteFillObject,
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(23,33,43,0.32)',
  },
  sheetPanel: {
    width: '100%',
    maxHeight: '76%',
    minHeight: 440,
    backgroundColor: colors.background,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    paddingTop: 10,
    shadowColor: shadows.elevated.shadowColor,
    shadowOffset: { width: 0, height: -14 },
    shadowOpacity: 0.16,
    shadowRadius: 30,
    elevation: 8,
  },
  sheetPanelWide: {
    maxWidth: 720,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 10,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.button,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  professionHeader: {
    minHeight: 122,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: 8,
    marginBottom: spacing.lg,
    ...shadows.medium,
  },
  professionHeaderText: {
    flex: 1,
    marginHorizontal: 14,
  },
  professionEyebrow: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    marginBottom: 4,
  },
  professionTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: 0,
  },
  professionMeta: {
    marginTop: 4,
  },
  professionMetaText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.84)',
    fontWeight: '500',
  },
  professionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  content: {
    backgroundColor: folderPageBackground,
  },
  contentContainer: {
    width: '100%',
    maxWidth: 410,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: Platform.OS === 'ios' ? 30 : 24,
  },
  contentContainerWide: {
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
    paddingHorizontal: 26,
  },
  // 搜索框
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.input,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.fontSize.body,
    color: colors.text,
    paddingVertical: 12,
  },
  filterButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    marginLeft: 8,
  },
  filterMenu: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.card,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  filterSection: {
    marginBottom: spacing.md,
  },
  filterSectionTitle: {
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    color: colors.subtext,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
  },
  filterOptions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: borderRadius.small,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterOptionActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  filterOptionText: {
    marginLeft: 6,
    fontSize: typography.fontSize.small,
    color: colors.subtext,
    fontWeight: typography.fontWeight.medium,
  },
  filterOptionTextActive: {
    color: colors.primary,
  },
  filterChips: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterChip: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: typography.fontSize.small,
    color: colors.subtext,
    fontWeight: typography.fontWeight.medium,
  },
  filterChipTextActive: {
    color: colors.white,
  },
  departmentsSection: {
    marginBottom: spacing.lg,
  },
  headerControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  headerActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backToProfessionButton: {
    maxWidth: '74%',
    height: 38,
    borderRadius: 19,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 6,
    paddingRight: 14,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backToProfessionText: {
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
    color: colors.text,
    marginLeft: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
    gap: 14,
  },
  sectionTitle: {
    fontSize: 30,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
    letterSpacing: 0,
  },
  sectionCaption: {
    fontSize: typography.fontSize.small,
    color: colors.subtext,
    lineHeight: 18,
    marginTop: 6,
    maxWidth: 280,
  },
  sectionHeaderMark: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryPanel: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
    ...shadows.light,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: typography.fontWeight.black,
    color: colors.primary,
  },
  summaryLabel: {
    marginTop: 2,
    fontSize: 12,
    color: colors.subtext,
    fontWeight: typography.fontWeight.semibold,
  },
  summaryDivider: {
    width: 1,
    height: 38,
    backgroundColor: colors.borderSoft,
  },
  sectionSearchButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionSearchButtonActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.border,
  },
  sectionActionDisabled: {
    opacity: 0.62,
  },
  sectionStatusMessage: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: borderRadius.small,
    backgroundColor: colors.errorSoft,
    marginBottom: 12,
  },
  sectionStatusMessageText: {
    flex: 1,
    color: colors.errorText,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    lineHeight: 18,
  },
  inlineSearchContainer: {
    height: 44,
    borderRadius: borderRadius.input,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 13,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inlineSearchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.regular,
    color: colors.text,
    paddingVertical: 0,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: borderRadius.button,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '500',
    marginRight: 4,
  },
  departmentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  departmentGridWide: {
    justifyContent: 'flex-start',
    columnGap: 14,
    rowGap: 14,
  },
  departmentFolderCard: {
    width: '48%',
    height: 124,
    borderRadius: 18,
    overflow: 'visible',
    shadowColor: shadows.elevated.shadowColor,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 2,
  },
  departmentCardWide: {
    width: '31.6%',
  },
  departmentFolderCardManageable: {
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  departmentFolderCardPressed: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    transform: [{ scale: 0.98 }],
  },
  departmentFolderSurface: {
    flex: 1,
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingBottom: 11,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  folderShapeSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  departmentManageInsetSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 4,
  },
  folderPaperSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
  },
  folderSvgMuted: {
    opacity: 0.82,
  },
  folderPaperSvgMuted: {
    opacity: 0.68,
  },
  folderFrontCoverSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 7,
  },
  departmentManageBadge: {
    position: 'absolute',
    top: 2,
    left: '65%',
    zIndex: 12,
    width: '22%',
    height: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 2,
  },
  departmentManageBadgeMobile: {
    top: 2,
    left: '64%',
    width: '24%',
    height: 17,
    columnGap: 2,
  },
  departmentManageBadgeGlyph: {
    color: colors.primaryDark,
    fontSize: 10,
    fontWeight: typography.fontWeight.extrabold,
    lineHeight: 11,
    includeFontPadding: false,
    textAlign: 'center',
    transform: [{ translateY: -2 }],
  },
  departmentManageBadgeGlyphMobile: {
    fontSize: 9.5,
    lineHeight: 10.5,
    transform: [{ translateY: -3 }],
  },
  folderFooter: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    zIndex: 11,
    gap: 8,
  },
  folderFooterCopy: {
    flex: 1,
    minWidth: 0,
  },
  departmentFolderName: {
    fontSize: 15,
    fontWeight: typography.fontWeight.black,
    color: colors.white,
    lineHeight: 19,
    letterSpacing: 0,
  },
  departmentFolderMeta: {
    marginTop: 1,
    fontSize: 13,
    fontWeight: typography.fontWeight.semibold,
    color: 'rgba(255,255,255,0.86)',
    lineHeight: 17,
  },
  departmentCard: {
    width: '100%',
    backgroundColor: colors.glass,
    padding: spacing.md,
    borderRadius: borderRadius.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.light,
  },
  departmentCardContent: {
    flex: 1,
  },
  departmentIcon: {
    width: 64,
    height: 64,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  departmentName: {
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
    lineHeight: 20,
    marginBottom: 8,
  },
  departmentMeta: {
    flexDirection: 'row',
    gap: 12,
  },
  departmentMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  departmentMetaText: {
    fontSize: typography.fontSize.caption,
    color: colors.subtext,
  },
  departmentStatus: {
    marginTop: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  statusText: {
    marginLeft: 4,
    fontSize: 11,
    fontWeight: typography.fontWeight.semibold,
  },
  departmentStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  departmentMemberInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  departmentMembers: {
    fontSize: typography.fontSize.small,
    color: colors.subtext,
  },
  departmentCountBadge: {
    minWidth: 40,
    height: 30,
    borderRadius: borderRadius.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  departmentCountText: {
    fontSize: 15,
    fontWeight: '800',
  },
  departmentActivity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activityText: {
    fontSize: 12,
    fontWeight: '500',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: borderRadius.button,
    marginTop: 16,
  },
  createButtonText: {
    fontSize: typography.fontSize.small,
    fontWeight: typography.fontWeight.semibold,
    color: colors.white,
  },
  emptyContainer: {
    backgroundColor: colors.surface,
    padding: 48,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginVertical: spacing.lg,
    ...shadows.light,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  emptyHint: {
    fontSize: 14,
    color: colors.subtext,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.lg,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
    ...shadows.light,
  },
  emptyButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
    marginLeft: 8,
  },
  emptyText: {
    fontSize: typography.fontSize.smallTitle,
    fontWeight: typography.fontWeight.semibold,
    color: colors.subtext,
    marginTop: 16,
    marginBottom: spacing.sm,
  },
  emptySubtext: {
    fontSize: typography.fontSize.body,
    color: colors.subtext,
    textAlign: 'center',
    lineHeight: 20,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: typography.fontSize.smallTitle,
    color: colors.error,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  backButtonText: {
    fontSize: typography.fontSize.body,
    color: colors.primary,
    fontWeight: typography.fontWeight.semibold,
  },

});

export default DepartmentPage;
