import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Paper,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Grid,
  Chip,
  FormControlLabel,
  Switch,
  Collapse,
  IconButton,
  Typography,
  Autocomplete,
} from '@mui/material';
import {
  Search as SearchIcon,
  Clear as ClearIcon,
  FilterList as FilterIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';
import { SearchCriteria } from '@/types/client';
import { KITAKYUSHU_WARDS, HANDBOOK_TYPES, SUPPORT_LEVELS } from '@/utils/constants';

// デバウンス関数
function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

interface ClientSearchFilterProps {
  onSearch: (criteria: SearchCriteria) => void;
  onClear: () => void;
  loading?: boolean;
}

const ClientSearchFilter: React.FC<ClientSearchFilterProps> = ({
  onSearch,
  onClear,
  loading = false,
}) => {
  const [searchCriteria, setSearchCriteria] = useState<SearchCriteria>({});
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [nameSearchValue, setNameSearchValue] = useState('');

  // リアルタイム検索用のデバウンス
  const debouncedSearch = useCallback(
    debounce((criteria: SearchCriteria) => {
      onSearch(criteria);
    }, 300), // 300ms後に検索実行
    [onSearch]
  );

  const handleInputChange = (field: keyof SearchCriteria, value: any) => {
    const newCriteria = {
      ...searchCriteria,
      [field]: value || undefined,
    };
    setSearchCriteria(newCriteria);

    // 氏名検索の場合はリアルタイム検索を実行
    if (field === 'name') {
      setNameSearchValue(value || '');
      if (value && value.length >= 1) {
        // 1文字以上入力されたらリアルタイム検索
        const cleanCriteria = Object.entries(newCriteria).reduce((acc, [key, val]) => {
          if (val !== undefined && val !== '' && val !== null) {
            acc[key as keyof SearchCriteria] = val;
          }
          return acc;
        }, {} as SearchCriteria);
        debouncedSearch(cleanCriteria);
      } else if (!value || value.length === 0) {
        // 空の場合は全件表示
        const cleanCriteria = Object.entries(newCriteria).reduce((acc, [key, val]) => {
          if (key !== 'name' && val !== undefined && val !== '' && val !== null) {
            acc[key as keyof SearchCriteria] = val;
          }
          return acc;
        }, {} as SearchCriteria);
        debouncedSearch(cleanCriteria);
      }
    }
  };

  const handleSearch = () => {
    console.log('ClientSearchFilter: handleSearch called with searchCriteria:', searchCriteria);
    
    // Remove empty values
    const cleanCriteria = Object.entries(searchCriteria).reduce((acc, [key, value]) => {
      if (value !== undefined && value !== '' && value !== null) {
        acc[key as keyof SearchCriteria] = value;
      }
      return acc;
    }, {} as SearchCriteria);
    
    console.log('ClientSearchFilter: cleanCriteria:', cleanCriteria);
    onSearch(cleanCriteria);
  };

  const handleClear = () => {
    setSearchCriteria({});
    setNameSearchValue('');
    onClear();
  };

  const hasActiveFilters = Object.values(searchCriteria).some(value => 
    value !== undefined && value !== '' && value !== null
  );

  const getActiveFiltersCount = () => {
    return Object.values(searchCriteria).filter(value => 
      value !== undefined && value !== '' && value !== null
    ).length;
  };

  return (
    <Paper sx={{ p: 3, mb: 3 }}>
      <Grid container spacing={2} alignItems="center">
        {/* 基本検索 */}
        <Grid item xs={12} md={3}>
          <TextField
            fullWidth
            label="氏名で検索"
            placeholder="田中太郎 / タナカタロウ"
            value={nameSearchValue}
            onChange={(e) => handleInputChange('name', e.target.value)}
            InputProps={{
              startAdornment: <SearchIcon color="action" sx={{ mr: 1 }} />,
            }}
            helperText="姓名またはカナで部分検索可能（スペース区切り可）"
          />
        </Grid>

        <Grid item xs={12} md={2}>
          <TextField
            fullWidth
            label="対象者コード"
            placeholder="202401001"
            value={searchCriteria.clientCode || ''}
            onChange={(e) => handleInputChange('clientCode', e.target.value)}
            helperText="部分一致検索"
          />
        </Grid>

        <Grid item xs={12} md={2}>
          <FormControl fullWidth>
            <InputLabel>区</InputLabel>
            <Select
              value={searchCriteria.ward || ''}
              onChange={(e) => handleInputChange('ward', e.target.value)}
              label="区"
            >
              <MenuItem value="">すべて</MenuItem>
              {KITAKYUSHU_WARDS.map((ward) => (
                <MenuItem key={ward} value={ward}>
                  {ward}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        {/* 検索・クリアボタン */}
        <Grid item xs={12} md={2}>
          <Box display="flex" gap={1} flexDirection="column">
            <Button
              variant="contained"
              onClick={handleSearch}
              disabled={loading}
              startIcon={<SearchIcon />}
              size="small"
            >
              検索
            </Button>
            <Button
              variant="outlined"
              onClick={handleClear}
              disabled={loading}
              startIcon={<ClearIcon />}
              size="small"
            >
              クリア
            </Button>
          </Box>
        </Grid>

        {/* 詳細フィルター切り替え */}
        <Grid item xs={12} md={3}>
          <Box display="flex" justifyContent="flex-end" alignItems="center">
            <Button
              variant="text"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              startIcon={<FilterIcon />}
              endIcon={showAdvancedFilters ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            >
              詳細フィルター
              {hasActiveFilters && (
                <Chip 
                  label={getActiveFiltersCount()} 
                  size="small" 
                  color="primary" 
                  sx={{ ml: 1 }} 
                />
              )}
            </Button>
          </Box>
        </Grid>
      </Grid>

      {/* 詳細フィルター */}
      <Collapse in={showAdvancedFilters}>
        <Box mt={3} pt={3} borderTop={1} borderColor="divider">
          <Typography variant="subtitle2" gutterBottom color="text.secondary">
            詳細フィルター
          </Typography>
          
          {/* 第1行：住所・手帳情報 */}
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                label="住所で検索"
                placeholder="北九州市小倉北区"
                value={searchCriteria.address || ''}
                onChange={(e) => handleInputChange('address', e.target.value)}
                helperText="住所の部分一致検索"
              />
            </Grid>

            <Grid item xs={12} md={3}>
              <FormControl fullWidth>
                <InputLabel>手帳種別</InputLabel>
                <Select
                  value={searchCriteria.handbookType || ''}
                  onChange={(e) => handleInputChange('handbookType', e.target.value)}
                  label="手帳種別"
                >
                  <MenuItem value="">すべて</MenuItem>
                  {Object.entries(HANDBOOK_TYPES).map(([key, label]) => (
                    <MenuItem key={key} value={key}>
                      {label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                label="手帳等級"
                placeholder="A1、B2、1級など"
                value={searchCriteria.handbookGrade || ''}
                onChange={(e) => handleInputChange('handbookGrade', e.target.value)}
                helperText="等級の部分一致検索"
              />
            </Grid>

            <Grid item xs={12} md={3}>
              <FormControl fullWidth>
                <InputLabel>支援区分</InputLabel>
                <Select
                  value={searchCriteria.supportLevel || ''}
                  onChange={(e) => handleInputChange('supportLevel', e.target.value)}
                  label="支援区分"
                >
                  <MenuItem value="">すべて</MenuItem>
                  {SUPPORT_LEVELS.map((level) => (
                    <MenuItem key={level} value={level}>
                      区分{level}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          </Grid>

          {/* 第2行：年齢・期限設定 */}
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12} md={2}>
              <TextField
                fullWidth
                label="最小年齢"
                type="number"
                inputProps={{ min: 0, max: 150 }}
                value={searchCriteria.ageMin || ''}
                onChange={(e) => handleInputChange('ageMin', e.target.value ? parseInt(e.target.value) : undefined)}
              />
            </Grid>

            <Grid item xs={12} md={2}>
              <TextField
                fullWidth
                label="最大年齢"
                type="number"
                inputProps={{ min: 0, max: 150 }}
                value={searchCriteria.ageMax || ''}
                onChange={(e) => handleInputChange('ageMax', e.target.value ? parseInt(e.target.value) : undefined)}
              />
            </Grid>

            <Grid item xs={12} md={3}>
              <FormControl fullWidth>
                <InputLabel>期限状況</InputLabel>
                <Select
                  value={searchCriteria.expiryStatus || ''}
                  onChange={(e) => handleInputChange('expiryStatus', e.target.value)}
                  label="期限状況"
                >
                  <MenuItem value="">すべて</MenuItem>
                  <MenuItem value="expiring_soon">期限切れ間近（90日以内）</MenuItem>
                  <MenuItem value="handbook_expiring">手帳期限切れ間近</MenuItem>
                  <MenuItem value="support_level_expiring">支援区分期限切れ間近</MenuItem>
                  <MenuItem value="expired">期限切れ</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={12} md={2}>
              <TextField
                fullWidth
                label="期限日数"
                type="number"
                inputProps={{ min: 1, max: 365 }}
                value={searchCriteria.expiryDays || 90}
                onChange={(e) => handleInputChange('expiryDays', e.target.value ? parseInt(e.target.value) : 90)}
                helperText="期限切れ間近の判定日数"
              />
            </Grid>

            <Grid item xs={12} md={3}>
              <Box display="flex" flexDirection="column" gap={1}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={searchCriteria.expiryAlert || false}
                      onChange={(e) => handleInputChange('expiryAlert', e.target.checked)}
                    />
                  }
                  label="緊急アラートのみ"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={searchCriteria.hasDisabilityInfo ?? true}
                      onChange={(e) => handleInputChange('hasDisabilityInfo', e.target.checked)}
                    />
                  }
                  label="障害情報あり"
                />
              </Box>
            </Grid>
          </Grid>

          {/* 第3行：ソート設定 */}
          <Grid container spacing={2}>
            <Grid item xs={12} md={3}>
              <FormControl fullWidth>
                <InputLabel>ソート項目</InputLabel>
                <Select
                  value={searchCriteria.sortBy || 'createdAt'}
                  onChange={(e) => handleInputChange('sortBy', e.target.value)}
                  label="ソート項目"
                >
                  <MenuItem value="name">氏名</MenuItem>
                  <MenuItem value="clientCode">対象者コード</MenuItem>
                  <MenuItem value="birthDate">生年月日</MenuItem>
                  <MenuItem value="createdAt">登録日</MenuItem>
                  <MenuItem value="updatedAt">更新日</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={12} md={3}>
              <FormControl fullWidth>
                <InputLabel>ソート順</InputLabel>
                <Select
                  value={searchCriteria.sortOrder || 'desc'}
                  onChange={(e) => handleInputChange('sortOrder', e.target.value)}
                  label="ソート順"
                >
                  <MenuItem value="asc">昇順</MenuItem>
                  <MenuItem value="desc">降順</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={12} md={6}>
              <Box display="flex" alignItems="center" gap={2} pt={2}>
                <Typography variant="body2" color="text.secondary">
                  高度な検索機能を利用して、より詳細な条件で対象者を絞り込むことができます。
                </Typography>
              </Box>
            </Grid>
          </Grid>
        </Box>
      </Collapse>

      {/* アクティブフィルター表示 */}
      {hasActiveFilters && (
        <Box mt={2} pt={2} borderTop={1} borderColor="divider">
          <Typography variant="caption" color="text.secondary" gutterBottom>
            適用中のフィルター:
          </Typography>
          <Box display="flex" flexWrap="wrap" gap={1} mt={1}>
            {searchCriteria.name && (
              <Chip
                label={`氏名: ${searchCriteria.name}`}
                size="small"
                onDelete={() => handleInputChange('name', '')}
              />
            )}
            {searchCriteria.clientCode && (
              <Chip
                label={`対象者コード: ${searchCriteria.clientCode}`}
                size="small"
                onDelete={() => handleInputChange('clientCode', '')}
              />
            )}
            {searchCriteria.ward && (
              <Chip
                label={`区: ${searchCriteria.ward}`}
                size="small"
                onDelete={() => handleInputChange('ward', '')}
              />
            )}
            {searchCriteria.address && (
              <Chip
                label={`住所: ${searchCriteria.address}`}
                size="small"
                onDelete={() => handleInputChange('address', '')}
              />
            )}
            {searchCriteria.handbookType && (
              <Chip
                label={`手帳: ${HANDBOOK_TYPES[searchCriteria.handbookType as keyof typeof HANDBOOK_TYPES]}`}
                size="small"
                onDelete={() => handleInputChange('handbookType', '')}
              />
            )}
            {searchCriteria.handbookGrade && (
              <Chip
                label={`手帳等級: ${searchCriteria.handbookGrade}`}
                size="small"
                onDelete={() => handleInputChange('handbookGrade', '')}
              />
            )}
            {searchCriteria.supportLevel && (
              <Chip
                label={`支援区分: 区分${searchCriteria.supportLevel}`}
                size="small"
                onDelete={() => handleInputChange('supportLevel', '')}
              />
            )}
            {(searchCriteria.ageMin !== undefined || searchCriteria.ageMax !== undefined) && (
              <Chip
                label={`年齢: ${searchCriteria.ageMin || ''}${searchCriteria.ageMin !== undefined && searchCriteria.ageMax !== undefined ? '～' : ''}${searchCriteria.ageMax || ''}歳`}
                size="small"
                onDelete={() => {
                  handleInputChange('ageMin', undefined);
                  handleInputChange('ageMax', undefined);
                }}
              />
            )}
            {searchCriteria.expiryStatus && (
              <Chip
                label={`期限状況: ${
                  searchCriteria.expiryStatus === 'expiring_soon' ? '期限切れ間近' :
                  searchCriteria.expiryStatus === 'handbook_expiring' ? '手帳期限切れ間近' :
                  searchCriteria.expiryStatus === 'support_level_expiring' ? '支援区分期限切れ間近' :
                  searchCriteria.expiryStatus === 'expired' ? '期限切れ' : ''
                }`}
                size="small"
                onDelete={() => handleInputChange('expiryStatus', '')}
              />
            )}
            {searchCriteria.expiryDays !== undefined && searchCriteria.expiryDays !== 90 && (
              <Chip
                label={`期限日数: ${searchCriteria.expiryDays}日`}
                size="small"
                onDelete={() => handleInputChange('expiryDays', 90)}
              />
            )}
            {searchCriteria.expiryAlert && (
              <Chip
                label="緊急アラート"
                size="small"
                color="error"
                onDelete={() => handleInputChange('expiryAlert', false)}
              />
            )}
            {searchCriteria.hasDisabilityInfo === false && (
              <Chip
                label="障害情報なし"
                size="small"
                color="warning"
                onDelete={() => handleInputChange('hasDisabilityInfo', true)}
              />
            )}
            {searchCriteria.sortBy && searchCriteria.sortBy !== 'createdAt' && (
              <Chip
                label={`ソート: ${
                  searchCriteria.sortBy === 'name' ? '氏名' :
                  searchCriteria.sortBy === 'clientCode' ? '対象者コード' :
                  searchCriteria.sortBy === 'birthDate' ? '生年月日' :
                  searchCriteria.sortBy === 'updatedAt' ? '更新日' : '登録日'
                }${searchCriteria.sortOrder === 'asc' ? '(昇順)' : '(降順)'}`}
                size="small"
                variant="outlined"
                onDelete={() => {
                  handleInputChange('sortBy', 'createdAt');
                  handleInputChange('sortOrder', 'desc');
                }}
              />
            )}
          </Box>
        </Box>
      )}
    </Paper>
  );
};

export default ClientSearchFilter;