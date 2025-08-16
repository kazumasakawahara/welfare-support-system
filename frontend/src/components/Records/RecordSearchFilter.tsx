import React, { useState } from 'react';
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
  Autocomplete,
  Typography,
  Collapse,
  IconButton,
  Divider,
} from '@mui/material';
import {
  Search as SearchIcon,
  Clear as ClearIcon,
  FilterList as FilterIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  DateRange as DateRangeIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { RecordSearchCriteria } from '@/types/record';
import { RECORD_TYPES } from '@/utils/constants';

interface RecordSearchFilterProps {
  onSearch: (criteria: RecordSearchCriteria) => void;
  onClear: () => void;
  loading?: boolean;
  availableClients?: { id: string; name: string }[];
  availableTags?: string[];
}

const RecordSearchFilter: React.FC<RecordSearchFilterProps> = ({
  onSearch,
  onClear,
  loading = false,
  availableClients = [],
  availableTags = [],
}) => {
  const [searchCriteria, setSearchCriteria] = useState<RecordSearchCriteria>({});
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const handleInputChange = (field: keyof RecordSearchCriteria, value: any) => {
    setSearchCriteria(prev => ({
      ...prev,
      [field]: value || undefined,
    }));
  };

  const handleDateChange = (field: 'dateFrom' | 'dateTo', value: string) => {
    setSearchCriteria(prev => ({
      ...prev,
      [field]: value ? new Date(value) : undefined,
    }));
  };

  const handleTagsChange = (tags: string[]) => {
    setSelectedTags(tags);
    setSearchCriteria(prev => ({
      ...prev,
      tags: tags.length > 0 ? tags : undefined,
    }));
  };

  const handleSearch = () => {
    // 空の値を除去
    const cleanCriteria = Object.entries(searchCriteria).reduce((acc, [key, value]) => {
      if (value !== undefined && value !== '' && value !== null) {
        if (Array.isArray(value) && value.length === 0) {
          return acc;
        }
        acc[key as keyof RecordSearchCriteria] = value;
      }
      return acc;
    }, {} as RecordSearchCriteria);
    
    onSearch(cleanCriteria);
  };

  const handleClear = () => {
    setSearchCriteria({});
    setSelectedTags([]);
    onClear();
  };

  const hasActiveFilters = Object.values(searchCriteria).some(value => 
    value !== undefined && value !== '' && value !== null && 
    (!Array.isArray(value) || value.length > 0)
  );

  const getActiveFiltersCount = () => {
    return Object.values(searchCriteria).filter(value => 
      value !== undefined && value !== '' && value !== null &&
      (!Array.isArray(value) || value.length > 0)
    ).length;
  };

  const formatDateForInput = (date: Date | undefined): string => {
    if (!date) return '';
    return format(date, 'yyyy-MM-dd');
  };

  return (
    <Paper sx={{ p: 3, mb: 3 }}>
      <Grid container spacing={2} alignItems="center">
        {/* 基本検索 */}
        <Grid item xs={12} md={4}>
          <TextField
            fullWidth
            label="キーワード検索"
            placeholder="タイトルや内容で検索"
            value={searchCriteria.keyword || ''}
            onChange={(e) => handleInputChange('keyword', e.target.value)}
            InputProps={{
              startAdornment: <SearchIcon color="action" sx={{ mr: 1 }} />,
            }}
          />
        </Grid>

        <Grid item xs={12} md={3}>
          <FormControl fullWidth>
            <InputLabel>対象者</InputLabel>
            <Select
              value={searchCriteria.clientId || ''}
              onChange={(e) => handleInputChange('clientId', e.target.value)}
              label="対象者"
            >
              <MenuItem value="">すべて</MenuItem>
              {availableClients.map((client) => (
                <MenuItem key={client.id} value={client.id}>
                  {client.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        <Grid item xs={12} md={2}>
          <FormControl fullWidth>
            <InputLabel>記録分類</InputLabel>
            <Select
              value={searchCriteria.category || ''}
              onChange={(e) => handleInputChange('category', e.target.value)}
              label="記録分類"
            >
              <MenuItem value="">すべて</MenuItem>
              {Object.entries(RECORD_TYPES).map(([key, label]) => (
                <MenuItem key={key} value={key}>
                  {label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        {/* 検索・クリアボタン */}
        <Grid item xs={12} md={3}>
          <Box display="flex" gap={1}>
            <Button
              variant="contained"
              onClick={handleSearch}
              disabled={loading}
              startIcon={<SearchIcon />}
              fullWidth
            >
              検索
            </Button>
            <Button
              variant="outlined"
              onClick={handleClear}
              disabled={loading}
              startIcon={<ClearIcon />}
            >
              クリア
            </Button>
          </Box>
        </Grid>

        {/* 詳細フィルター切り替え */}
        <Grid item xs={12}>
          <Box display="flex" justifyContent="space-between" alignItems="center">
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
        <Box mt={3} pt={3}>
          <Divider sx={{ mb: 3 }} />
          <Typography variant="subtitle2" gutterBottom color="text.secondary">
            詳細フィルター
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                label="開始日"
                type="date"
                value={formatDateForInput(searchCriteria.dateFrom)}
                onChange={(e) => handleDateChange('dateFrom', e.target.value)}
                InputLabelProps={{
                  shrink: true,
                }}
                InputProps={{
                  startAdornment: <DateRangeIcon color="action" sx={{ mr: 1 }} />,
                }}
              />
            </Grid>

            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                label="終了日"
                type="date"
                value={formatDateForInput(searchCriteria.dateTo)}
                onChange={(e) => handleDateChange('dateTo', e.target.value)}
                InputLabelProps={{
                  shrink: true,
                }}
                InputProps={{
                  startAdornment: <DateRangeIcon color="action" sx={{ mr: 1 }} />,
                }}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Autocomplete
                multiple
                options={availableTags}
                value={selectedTags}
                onChange={(_, newValue) => handleTagsChange(newValue)}
                renderTags={(value, getTagProps) =>
                  value.map((option, index) => (
                    <Chip
                      variant="outlined"
                      label={option}
                      {...getTagProps({ index })}
                      key={option}
                    />
                  ))
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="タグで絞り込み"
                    placeholder="タグを選択"
                  />
                )}
              />
            </Grid>
          </Grid>
        </Box>
      </Collapse>

      {/* アクティブフィルター表示 */}
      {hasActiveFilters && (
        <Box mt={2} pt={2}>
          <Divider sx={{ mb: 2 }} />
          <Typography variant="caption" color="text.secondary" gutterBottom>
            適用中のフィルター:
          </Typography>
          <Box display="flex" flexWrap="wrap" gap={1} mt={1}>
            {searchCriteria.keyword && (
              <Chip
                label={`キーワード: ${searchCriteria.keyword}`}
                size="small"
                onDelete={() => handleInputChange('keyword', '')}
              />
            )}
            {searchCriteria.clientId && (
              <Chip
                label={`対象者: ${availableClients.find(c => c.id === searchCriteria.clientId)?.name || searchCriteria.clientId}`}
                size="small"
                onDelete={() => handleInputChange('clientId', '')}
              />
            )}
            {searchCriteria.category && (
              <Chip
                label={`分類: ${RECORD_TYPES[searchCriteria.category as keyof typeof RECORD_TYPES]}`}
                size="small"
                onDelete={() => handleInputChange('category', '')}
              />
            )}
            {searchCriteria.dateFrom && (
              <Chip
                label={`開始日: ${format(searchCriteria.dateFrom, 'yyyy/MM/dd')}`}
                size="small"
                onDelete={() => handleDateChange('dateFrom', '')}
              />
            )}
            {searchCriteria.dateTo && (
              <Chip
                label={`終了日: ${format(searchCriteria.dateTo, 'yyyy/MM/dd')}`}
                size="small"
                onDelete={() => handleDateChange('dateTo', '')}
              />
            )}
            {selectedTags.map((tag) => (
              <Chip
                key={tag}
                label={`タグ: ${tag}`}
                size="small"
                onDelete={() => handleTagsChange(selectedTags.filter(t => t !== tag))}
              />
            ))}
          </Box>
        </Box>
      )}
    </Paper>
  );
};

export default RecordSearchFilter;