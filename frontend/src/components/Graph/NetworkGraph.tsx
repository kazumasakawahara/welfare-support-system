import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Tooltip,
  ButtonGroup,
  Chip,
  Card,
  CardContent,
  Collapse,
} from '@mui/material';
import {
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon,
  CenterFocusStrong as CenterIcon,
  Fullscreen as FullscreenIcon,
  Info as InfoIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';

// グラフデータの型定義
export interface GraphNode {
  id: string;
  label: string;
  type: 'client' | 'supporter' | 'facility' | 'service' | 'government';
  properties: {
    name: string;
    ward?: string;
    role?: string;
    serviceType?: string;
    address?: string;
    phone?: string;
    [key: string]: any;
  };
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface GraphLink {
  id: string;
  source: string | GraphNode;
  target: string | GraphNode;
  type: 'supports' | 'uses_service' | 'manages' | 'coordinates' | 'refers';
  properties: {
    relationship: string;
    startDate?: string;
    endDate?: string;
    strength?: number;
    [key: string]: any;
  };
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

interface NetworkGraphProps {
  data: GraphData;
  width?: number;
  height?: number;
  onNodeClick?: (node: GraphNode) => void;
  onLinkClick?: (link: GraphLink) => void;
  selectedNodeId?: string;
}

// ノードタイプ別の色設定
const NODE_COLORS = {
  client: '#2196F3',      // 青 - 対象者
  supporter: '#4CAF50',   // 緑 - 支援者
  facility: '#FF9800',    // オレンジ - 施設
  service: '#9C27B0',     // 紫 - サービス
  government: '#F44336',  // 赤 - 行政
};

// リンクタイプ別の色設定
const LINK_COLORS = {
  supports: '#4CAF50',
  uses_service: '#2196F3',
  manages: '#FF9800',
  coordinates: '#9C27B0',
  refers: '#607D8B',
};

// 北九州市の区の座標（概算）
const WARD_POSITIONS = {
  '門司区': { x: 0.8, y: 0.2 },
  '小倉北区': { x: 0.5, y: 0.3 },
  '小倉南区': { x: 0.6, y: 0.6 },
  '若松区': { x: 0.2, y: 0.4 },
  '八幡東区': { x: 0.3, y: 0.7 },
  '八幡西区': { x: 0.1, y: 0.8 },
  '戸畑区': { x: 0.4, y: 0.5 },
};

const NetworkGraph: React.FC<NetworkGraphProps> = ({
  data,
  width = 800,
  height = 600,
  onNodeClick,
  onLinkClick,
  selectedNodeId,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [showLegend, setShowLegend] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);

  useEffect(() => {
    if (!svgRef.current || !data.nodes.length) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove(); // 既存の要素をクリア

    const container = svg.append('g').attr('class', 'graph-container');

    // ズーム機能の設定
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        container.attr('transform', event.transform);
        setZoomLevel(event.transform.k);
      });

    svg.call(zoom);

    // 力学シミュレーションの設定
    const simulation = d3.forceSimulation<GraphNode>(data.nodes)
      .force('link', d3.forceLink<GraphNode, GraphLink>(data.links)
        .id(d => d.id)
        .distance(100)
        .strength(0.5)
      )
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30));

    // 地理的配置の初期化
    data.nodes.forEach(node => {
      const ward = node.properties.ward;
      if (ward && WARD_POSITIONS[ward]) {
        const pos = WARD_POSITIONS[ward];
        node.x = pos.x * width;
        node.y = pos.y * height;
      }
    });

    // リンクの描画
    const links = container.selectAll('.link')
      .data(data.links)
      .enter()
      .append('line')
      .attr('class', 'link')
      .attr('stroke', d => LINK_COLORS[d.type] || '#999')
      .attr('stroke-width', d => Math.sqrt(d.properties.strength || 1) * 2)
      .attr('stroke-opacity', 0.6)
      .style('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation();
        onLinkClick?.(d);
      })
      .on('mouseover', function(event, d) {
        d3.select(this).attr('stroke-opacity', 1);
        
        // ツールチップ表示
        const tooltip = d3.select('body').append('div')
          .attr('class', 'graph-tooltip')
          .style('position', 'absolute')
          .style('background', 'rgba(0, 0, 0, 0.8)')
          .style('color', 'white')
          .style('padding', '8px')
          .style('border-radius', '4px')
          .style('font-size', '12px')
          .style('pointer-events', 'none')
          .style('z-index', 1000);

        tooltip.html(`
          <strong>${d.properties.relationship}</strong><br/>
          ${d.properties.startDate ? `開始: ${d.properties.startDate}` : ''}
        `)
        .style('left', (event.pageX + 10) + 'px')
        .style('top', (event.pageY - 10) + 'px');
      })
      .on('mouseout', function() {
        d3.select(this).attr('stroke-opacity', 0.6);
        d3.selectAll('.graph-tooltip').remove();
      });

    // ノードの描画
    const nodes = container.selectAll('.node')
      .data(data.nodes)
      .enter()
      .append('g')
      .attr('class', 'node')
      .style('cursor', 'pointer')
      .call(d3.drag<SVGGElement, GraphNode>()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        })
      );

    // ノードの円
    nodes.append('circle')
      .attr('r', d => {
        switch (d.type) {
          case 'client': return 20;
          case 'supporter': return 15;
          case 'facility': return 18;
          case 'service': return 12;
          case 'government': return 16;
          default: return 10;
        }
      })
      .attr('fill', d => NODE_COLORS[d.type] || '#999')
      .attr('stroke', d => selectedNodeId === d.id ? '#000' : '#fff')
      .attr('stroke-width', d => selectedNodeId === d.id ? 3 : 2)
      .on('click', (event, d) => {
        event.stopPropagation();
        setSelectedNode(d);
        onNodeClick?.(d);
      })
      .on('mouseover', function(event, d) {
        d3.select(this).attr('r', function() {
          const currentRadius = +d3.select(this).attr('r');
          return currentRadius * 1.2;
        });

        // ツールチップ表示
        const tooltip = d3.select('body').append('div')
          .attr('class', 'graph-tooltip')
          .style('position', 'absolute')
          .style('background', 'rgba(0, 0, 0, 0.8)')
          .style('color', 'white')
          .style('padding', '8px')
          .style('border-radius', '4px')
          .style('font-size', '12px')
          .style('pointer-events', 'none')
          .style('z-index', 1000);

        tooltip.html(`
          <strong>${d.properties.name}</strong><br/>
          タイプ: ${getNodeTypeLabel(d.type)}<br/>
          ${d.properties.ward ? `区: ${d.properties.ward}` : ''}
          ${d.properties.role ? `<br/>役割: ${d.properties.role}` : ''}
        `)
        .style('left', (event.pageX + 10) + 'px')
        .style('top', (event.pageY - 10) + 'px');
      })
      .on('mouseout', function(event, d) {
        d3.select(this).attr('r', function() {
          switch (d.type) {
            case 'client': return 20;
            case 'supporter': return 15;
            case 'facility': return 18;
            case 'service': return 12;
            case 'government': return 16;
            default: return 10;
          }
        });
        d3.selectAll('.graph-tooltip').remove();
      });

    // ノードのラベル
    nodes.append('text')
      .text(d => d.properties.name.length > 8 ? d.properties.name.substring(0, 8) + '...' : d.properties.name)
      .attr('text-anchor', 'middle')
      .attr('dy', 35)
      .attr('font-size', '10px')
      .attr('font-weight', 'bold')
      .attr('fill', '#333')
      .style('pointer-events', 'none');

    // シミュレーションの更新
    simulation.on('tick', () => {
      links
        .attr('x1', d => (d.source as GraphNode).x!)
        .attr('y1', d => (d.source as GraphNode).y!)
        .attr('x2', d => (d.target as GraphNode).x!)
        .attr('y2', d => (d.target as GraphNode).y!);

      nodes.attr('transform', d => `translate(${d.x},${d.y})`);
    });

    // クリーンアップ
    return () => {
      simulation.stop();
      d3.selectAll('.graph-tooltip').remove();
    };
  }, [data, width, height, selectedNodeId, onNodeClick, onLinkClick]);

  const getNodeTypeLabel = (type: string): string => {
    const labels = {
      client: '対象者',
      supporter: '支援者',
      facility: '施設',
      service: 'サービス',
      government: '行政',
    };
    return labels[type as keyof typeof labels] || type;
  };

  const handleZoomIn = () => {
    const svg = d3.select(svgRef.current);
    svg.transition().call(
      d3.zoom<SVGSVGElement, unknown>().scaleBy as any,
      1.5
    );
  };

  const handleZoomOut = () => {
    const svg = d3.select(svgRef.current);
    svg.transition().call(
      d3.zoom<SVGSVGElement, unknown>().scaleBy as any,
      1 / 1.5
    );
  };

  const handleCenter = () => {
    const svg = d3.select(svgRef.current);
    svg.transition().call(
      d3.zoom<SVGSVGElement, unknown>().transform as any,
      d3.zoomIdentity
    );
  };

  const handleFullscreen = () => {
    if (containerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        containerRef.current.requestFullscreen();
      }
    }
  };

  return (
    <Box ref={containerRef} sx={{ position: 'relative', width: '100%', height: '100%' }}>
      {/* コントロールパネル */}
      <Box
        sx={{
          position: 'absolute',
          top: 16,
          right: 16,
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        <ButtonGroup orientation="vertical" variant="contained" size="small">
          <Tooltip title="拡大">
            <IconButton onClick={handleZoomIn}>
              <ZoomInIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="縮小">
            <IconButton onClick={handleZoomOut}>
              <ZoomOutIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="中央に戻す">
            <IconButton onClick={handleCenter}>
              <CenterIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="フルスクリーン">
            <IconButton onClick={handleFullscreen}>
              <FullscreenIcon />
            </IconButton>
          </Tooltip>
        </ButtonGroup>

        <Paper sx={{ p: 1, minWidth: 120 }}>
          <Typography variant="caption" display="block">
            ズーム: {Math.round(zoomLevel * 100)}%
          </Typography>
          <Typography variant="caption" display="block">
            ノード: {data.nodes.length}
          </Typography>
          <Typography variant="caption" display="block">
            リンク: {data.links.length}
          </Typography>
        </Paper>
      </Box>

      {/* 凡例 */}
      <Box
        sx={{
          position: 'absolute',
          top: 16,
          left: 16,
          zIndex: 1000,
        }}
      >
        <Card sx={{ minWidth: 200 }}>
          <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
            <Box display="flex" alignItems="center" mb={1}>
              <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
                凡例
              </Typography>
              <IconButton
                size="small"
                onClick={() => setShowLegend(!showLegend)}
              >
                {showLegend ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </IconButton>
            </Box>
            
            <Collapse in={showLegend}>
              <Box>
                <Typography variant="caption" display="block" gutterBottom>
                  ノードタイプ:
                </Typography>
                {Object.entries(NODE_COLORS).map(([type, color]) => (
                  <Box key={type} display="flex" alignItems="center" mb={0.5}>
                    <Box
                      sx={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        backgroundColor: color,
                        mr: 1,
                      }}
                    />
                    <Typography variant="caption">
                      {getNodeTypeLabel(type)}
                    </Typography>
                  </Box>
                ))}
                
                <Typography variant="caption" display="block" gutterBottom sx={{ mt: 1 }}>
                  関係性:
                </Typography>
                {Object.entries(LINK_COLORS).map(([type, color]) => (
                  <Box key={type} display="flex" alignItems="center" mb={0.5}>
                    <Box
                      sx={{
                        width: 16,
                        height: 2,
                        backgroundColor: color,
                        mr: 1,
                      }}
                    />
                    <Typography variant="caption">
                      {type}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Collapse>
          </CardContent>
        </Card>
      </Box>

      {/* 選択されたノードの詳細情報 */}
      {selectedNode && (
        <Box
          sx={{
            position: 'absolute',
            bottom: 16,
            left: 16,
            zIndex: 1000,
            maxWidth: 300,
          }}
        >
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                {selectedNode.properties.name}
              </Typography>
              <Chip
                label={getNodeTypeLabel(selectedNode.type)}
                color="primary"
                size="small"
                sx={{ mb: 1 }}
              />
              {selectedNode.properties.ward && (
                <Typography variant="body2" color="text.secondary">
                  区: {selectedNode.properties.ward}
                </Typography>
              )}
              {selectedNode.properties.role && (
                <Typography variant="body2" color="text.secondary">
                  役割: {selectedNode.properties.role}
                </Typography>
              )}
              {selectedNode.properties.address && (
                <Typography variant="body2" color="text.secondary">
                  住所: {selectedNode.properties.address}
                </Typography>
              )}
              {selectedNode.properties.phone && (
                <Typography variant="body2" color="text.secondary">
                  電話: {selectedNode.properties.phone}
                </Typography>
              )}
            </CardContent>
          </Card>
        </Box>
      )}

      {/* SVGグラフ */}
      <svg
        ref={svgRef}
        width={width}
        height={height}
        style={{ border: '1px solid #ddd', backgroundColor: '#fafafa' }}
      />
    </Box>
  );
};

export default NetworkGraph;